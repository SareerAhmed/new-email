import { and, eq, gte, lte, ne, sql, type SQL } from "drizzle-orm";
import { schema } from "@/lib/db/client";
import { zonedTime } from "@/lib/dates";

export type Filters = { from: string; to: string; via: string; event: string; country: string; device: string; bots: string };

export function readFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const g = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  return { from: g("from"), to: g("to"), via: g("via"), event: g("event"), country: g("country"), device: g("device"), bots: g("bots") };
}

export function whereFor(f: Filters, tz: string): SQL | undefined {
  const a = schema.accessLogs;
  const w: SQL[] = [];
  if (f.from) w.push(gte(a.viewedAt, zonedTime(f.from, "00:00", tz)));
  if (f.to) w.push(lte(a.viewedAt, zonedTime(f.to, "23:59", tz)));
  if (f.via.startsWith("share:")) w.push(eq(a.shareLinkId, f.via.slice(6)));
  else if (f.via) w.push(eq(a.via, f.via));
  if (f.event) w.push(eq(a.event, f.event));
  if (f.country) w.push(eq(a.country, f.country.toUpperCase()));
  if (f.device) w.push(eq(a.deviceType, f.device));
  if (f.bots !== "1") w.push(sql`coalesce(${a.deviceType}, '') <> 'bot'`);
  void ne;
  return w.length ? and(...w) : undefined;
}
