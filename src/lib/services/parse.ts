import { convert } from "html-to-text";
import { localDate, parseUserDate, addDaysIso } from "../dates";

export interface RawEmail {
  text?: string | null;
  html?: string | null;
  subject?: string | null;
  date?: Date | null;
}

export interface ParseOptions {
  tz: string;
  splitBullets: boolean;
  now?: Date;
}

export interface ParsedEmail {
  taskDate: string | null;
  tasks: string[];
  warnings: string[];
}

const QUOTE_HEADERS: RegExp[] = [
  /^-{2,}\s*Original Message\s*-{2,}/i,
  /^-{2,}\s*Forwarded message\s*-{2,}/i,
  /^_{10,}\s*$/,
  /^Le .+ a écrit\s*:$/i,
  /^Am .+ schrieb .+:$/i,
];
const SIGNOFF = [/^Sent from my /i, /^Get Outlook for /i, /^Sent from Mail for /i, /^Sent from Yahoo Mail/i];

/** Remove quoted replies, forwarded blocks and signatures. */
export function stripReplyAndSignature(body: string): string {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    // "On Mon, 1 Dec 2026, Bob <b@x.com> wrote:" — may wrap onto a 2nd line
    if (/^On\s.+/i.test(t) && (/wrote:\s*$/i.test(t) || /wrote:\s*$/i.test((lines[i + 1] ?? "").trim()))) break;
    if (/^From:\s/i.test(t)) {
      const next = (lines[i + 1] ?? "").trim();
      if (/^(Sent|Date|To):\s/i.test(next)) break;
      out.push(line);
      continue;
    }
    if (QUOTE_HEADERS.some((r) => r.test(t))) break;
    if (/^--\s?$/.test(line)) break; // standard signature delimiter "-- "
    if (SIGNOFF.some((r) => r.test(t))) break;
    if (t.startsWith(">")) continue;
    out.push(line);
  }
  return out.join("\n");
}

function normalise(text: string): string {
  return text
    .replace(/ /g, " ")
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const BULLET = /^\s*(?:[-*•‣▪◦]|\d{1,2}[.)])\s+(.+)$/;

export function parseEmail(raw: RawEmail, opts: ParseOptions): ParsedEmail {
  const warnings: string[] = [];
  const now = opts.now ?? new Date();
  let body = raw.text?.trim() ? raw.text : raw.html ? convert(raw.html, { wordwrap: false, selectors: [{ selector: "a", options: { ignoreHref: true } }, { selector: "img", format: "skip" }] }) : "";
  body = normalise(stripReplyAndSignature(body ?? ""));

  // Optional "Date: ..." override on the first non-empty line
  let taskDate: string | null = null;
  const lines = body.split("\n");
  const firstIdx = lines.findIndex((l) => l.trim() !== "");
  if (firstIdx >= 0) {
    const m = lines[firstIdx].trim().match(/^date\s*:\s*(.+)$/i);
    if (m) {
      const d = parseUserDate(m[1], opts.tz, now);
      if (d) {
        taskDate = d;
        lines.splice(firstIdx, 1);
        body = normalise(lines.join("\n"));
      } else {
        warnings.push(`Could not understand date "${m[1]}" — used email date instead`);
        lines.splice(firstIdx, 1);
        body = normalise(lines.join("\n"));
      }
    }
  }
  if (!taskDate) taskDate = localDate(raw.date ?? now, opts.tz);

  const tomorrow = addDaysIso(localDate(now, opts.tz), 1);
  if (taskDate > tomorrow) {
    warnings.push(`Date ${taskDate} is in the future — skipped`);
    return { taskDate: null, tasks: [], warnings };
  }

  if (!body) {
    const subj = (raw.subject ?? "").replace(/^(re|fw|fwd)\s*:\s*/i, "").trim();
    if (!subj) {
      warnings.push("Empty email — skipped");
      return { taskDate, tasks: [], warnings };
    }
    body = subj;
  }

  let tasks: string[] = [body];
  if (opts.splitBullets) {
    const bl = body.split("\n").filter((l) => l.trim() !== "");
    const bullets = bl.map((l) => l.match(BULLET)).filter(Boolean) as RegExpMatchArray[];
    if (bullets.length >= 2 && bullets.length === bl.length) tasks = bullets.map((m) => m[1].trim());
    else if (bullets.length >= 2) {
      // Mixed content: each bullet is a task, other lines attach to the previous task
      tasks = [];
      for (const l of bl) {
        const m = l.match(BULLET);
        if (m) tasks.push(m[1].trim());
        else if (tasks.length) tasks[tasks.length - 1] += `\n${l.trim()}`;
        else tasks.push(l.trim());
      }
    }
  }
  tasks = tasks.map((t) => t.slice(0, 5000)).filter(Boolean);
  return { taskDate, tasks, warnings };
}

export function senderAllowed(from: string | null | undefined, allowed: string[]): boolean {
  if (!allowed.length) return true;
  const f = (from ?? "").toLowerCase().trim();
  return allowed.some((a) => {
    const x = a.toLowerCase().trim();
    if (!x) return false;
    return x.startsWith("@") ? f.endsWith(x) : f === x;
  });
}
