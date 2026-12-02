import Papa from "papaparse";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "../db/client";
import { parseUserDate } from "../dates";

export interface ParsedSheet {
  sheets: string[];
  sheet: string;
  headers: string[];
  rows: unknown[][];
}

function cellValue(v: unknown): unknown {
  if (v == null) return null;
  if (v instanceof Date || typeof v === "number" || typeof v === "string" || typeof v === "boolean") return v;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (Array.isArray(o.richText)) return (o.richText as { text: string }[]).map((r) => r.text).join("");
    if ("result" in o) return cellValue(o.result);
    if ("text" in o) return String(o.text);
  }
  return String(v);
}

export async function parseUpload(buf: Buffer, filename: string, sheetName?: string): Promise<ParsedSheet> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    const text = buf.toString("utf8").replace(/^﻿/, "");
    const res = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
    const [headers = [], ...rows] = res.data;
    return { sheets: ["CSV"], sheet: "CSV", headers: headers.map((h, i) => String(h || `Column ${i + 1}`)), rows };
  }
  if (lower.endsWith(".xlsx")) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await wb.xlsx.load(buf as any);
    const sheets = wb.worksheets.map((w) => w.name);
    const ws = (sheetName && wb.getWorksheet(sheetName)) || wb.worksheets[0];
    if (!ws) throw new Error("The workbook has no sheets");
    const all: unknown[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals = (row.values as unknown[]).slice(1).map(cellValue);
      if (vals.some((v) => v !== null && String(v).trim() !== "")) all.push(vals);
    });
    const [headers = [], ...rows] = all;
    return { sheets, sheet: ws.name, headers: headers.map((h, i) => (h == null || h === "" ? `Column ${i + 1}` : String(h))), rows };
  }
  throw new Error("Unsupported file type — upload .csv or .xlsx");
}

export function guessColumns(headers: string[]) {
  const h = headers.map((x) => x.toLowerCase());
  const dateCol = Math.max(0, h.findIndex((x) => /date|day|when/.test(x)));
  let taskCol = h.findIndex((x) => /task|work|description|performed|activity|detail/.test(x));
  if (taskCol < 0) taskCol = dateCol === 0 ? 1 : 0;
  return { dateCol, taskCol };
}

export interface ValidRow {
  row: number;
  date: string;
  task: string;
  duplicate?: boolean;
}
export interface InvalidRow {
  row: number;
  reason: string;
  raw: string;
}

export async function validateRows(p: ParsedSheet, dateCol: number, taskCol: number, tz: string) {
  const valid: ValidRow[] = [];
  const invalid: InvalidRow[] = [];
  p.rows.forEach((r, i) => {
    const rowNo = i + 2; // +1 header, +1 human
    const date = parseUserDate(r[dateCol], tz);
    const task = r[taskCol] == null ? "" : String(r[taskCol]).trim();
    const raw = r.map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : c ?? "")).join(" | ").slice(0, 140);
    if (!date) invalid.push({ row: rowNo, reason: `Bad or empty date "${r[dateCol] ?? ""}"`, raw });
    else if (!task) invalid.push({ row: rowNo, reason: "Empty task", raw });
    else valid.push({ row: rowNo, date, task: task.slice(0, 5000) });
  });

  // Mark duplicates (same date + same text already in the log)
  const dates = [...new Set(valid.map((v) => v.date))];
  if (dates.length) {
    const existing = await db()
      .select({ d: schema.entries.taskDate, t: schema.entries.taskText })
      .from(schema.entries)
      .where(inArray(schema.entries.taskDate, dates));
    const set = new Set(existing.map((e) => `${e.d}|${e.t.trim().toLowerCase()}`));
    const seen = new Set<string>();
    for (const v of valid) {
      const k = `${v.date}|${v.task.toLowerCase()}`;
      if (set.has(k) || seen.has(k)) v.duplicate = true;
      seen.add(k);
    }
  }
  return { valid, invalid };
}

export async function commitImport(filename: string, rows: ValidRow[], skipDuplicates: boolean, skippedInvalid: number) {
  const use = skipDuplicates ? rows.filter((r) => !r.duplicate) : rows;
  const [batch] = await db()
    .insert(schema.importBatches)
    .values({ filename, rowCount: use.length, skippedCount: skippedInvalid + (rows.length - use.length) })
    .returning();
  const now = Date.now();
  for (let i = 0; i < use.length; i += 500) {
    await db()
      .insert(schema.entries)
      .values(
        use.slice(i, i + 500).map((r, j) => ({
          taskDate: r.date,
          taskText: r.task,
          source: "import",
          importBatchId: batch.id,
          // keep file order inside a day (first row shown first)
          receivedAt: new Date(now - (i + j) * 1000),
        })),
      );
  }
  return batch;
}

export async function undoImport(batchId: string) {
  await db().delete(schema.entries).where(eq(schema.entries.importBatchId, batchId));
  await db()
    .update(schema.importBatches)
    .set({ undoneAt: new Date() })
    .where(and(eq(schema.importBatches.id, batchId), isNull(schema.importBatches.undoneAt)));
}
