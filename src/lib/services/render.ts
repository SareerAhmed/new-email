import { asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { storage } from "../adapters/storage";
import { displayDate, formatLocal } from "../dates";
import { getSettings } from "./bootstrap";

export const CURRENT_KEY = "current/log.html";

export interface RenderEntry {
  taskDate: string;
  taskText: string;
}

export interface RenderOptions {
  title: string;
  groupMode: "rowspan" | "combine" | string;
  updatedLabel: string;
  privacyNote?: string;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const nl2br = (s: string) => escapeHtml(s).replace(/\n/g, "<br>");

/** Entries must already be sorted newest first. */
export function buildHtml(entries: RenderEntry[], o: RenderOptions): string {
  const groups: { date: string; tasks: string[] }[] = [];
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last && last.date === e.taskDate) last.tasks.push(e.taskText);
    else groups.push({ date: e.taskDate, tasks: [e.taskText] });
  }

  let rows = "";
  for (const g of groups) {
    const d = displayDate(g.date);
    if (o.groupMode === "combine") {
      const body = g.tasks.length === 1 ? nl2br(g.tasks[0]) : `<ul>${g.tasks.map((t) => `<li>${nl2br(t)}</li>`).join("")}</ul>`;
      rows += `<tr><td class="d" data-label="Date">${d}</td><td data-label="Task Performed">${body}</td></tr>\n`;
    } else {
      g.tasks.forEach((t, i) => {
        const dateCell = i === 0 ? `<td class="d" rowspan="${g.tasks.length}" data-label="Date">${d}</td>` : "";
        rows += `<tr${i > 0 ? ' class="cont"' : ""}>${dateCell}<td data-label="Task Performed">${nl2br(t)}</td></tr>\n`;
      });
    }
  }
  if (!rows) rows = `<tr><td colspan="2" class="empty">No tasks logged yet.</td></tr>`;

  const title = escapeHtml(o.title);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<style>
:root{--fg:#1d2433;--muted:#667085;--line:#e4e7ec;--head:#f2f4f7;--accent:#2f5bd3;--bg:#fff}
@media (prefers-color-scheme:dark){:root{--fg:#e6e8ec;--muted:#98a2b3;--line:#2b3140;--head:#1b202b;--accent:#7ea2ff;--bg:#11151c}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
main{max-width:980px;margin:0 auto;padding:32px 20px 48px}
h1{font-size:26px;margin:0 0 4px;letter-spacing:-.01em}
.meta{color:var(--muted);font-size:13px;margin-bottom:22px}
table{width:100%;border-collapse:collapse;border:1px solid var(--line)}
th,td{padding:10px 14px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{background:var(--head);font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
td.d{white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:600;width:1%;border-right:1px solid var(--line)}
td ul{margin:0;padding-left:18px}
.empty{color:var(--muted);text-align:center;padding:28px}
footer{margin-top:18px;color:var(--muted);font-size:12px}
@media (max-width:600px){
  table,thead,tbody,tr,td{display:block;border:0}
  thead{display:none}
  tr{border:1px solid var(--line);border-radius:8px;margin-bottom:10px;padding:8px 12px}
  tr.cont{margin-top:-10px;border-top:0;border-radius:0 0 8px 8px}
  td{padding:4px 0;border:0}
  td.d{border:0;color:var(--accent)}
}
@media print{body{background:#fff;color:#000}footer{display:none}th{background:#eee}tr{page-break-inside:avoid}}
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<div class="meta">Last updated ${escapeHtml(o.updatedLabel)}</div>
<table>
<thead><tr><th>Date</th><th>Task Performed</th></tr></thead>
<tbody>
${rows}</tbody>
</table>
<footer>${escapeHtml(o.privacyNote ?? "")}</footer>
</main>
</body>
</html>
`;
}

export const PRIVACY_NOTE =
  "Visits to this page are logged (IP address, approximate location, device) for security and access-tracking purposes.";

export async function renderCurrent() {
  const s = await getSettings();
  const rows = await db()
    .select({ taskDate: schema.entries.taskDate, taskText: schema.entries.taskText })
    .from(schema.entries)
    .where(eq(schema.entries.hidden, false))
    .orderBy(desc(schema.entries.taskDate), sql`${schema.entries.receivedAt} desc nulls last`, desc(schema.entries.createdAt), asc(schema.entries.lineNo));
  const html = buildHtml(rows, {
    title: s.logTitle,
    groupMode: s.groupMode,
    updatedLabel: `${formatLocal(new Date(), s.timezone, "yyyy/MMM/dd HH:mm")} (${s.timezone})`,
    privacyNote: PRIVACY_NOTE,
  });
  return { html, entryCount: rows.length };
}

/** Rebuild the HTML from the database and publish it. */
export async function publish() {
  const { html, entryCount } = await renderCurrent();
  await storage().put(CURRENT_KEY, html);
  await db()
    .update(schema.settings)
    .set({ publishedAt: new Date(), publishedVersion: sql`${schema.settings.publishedVersion} + 1` })
    .where(eq(schema.settings.id, 1));
  return { entryCount, bytes: Buffer.byteLength(html) };
}

export async function getPublishedHtml(): Promise<string> {
  const html = await storage().get(CURRENT_KEY);
  if (html) return html;
  await publish();
  return (await storage().get(CURRENT_KEY)) ?? "";
}
