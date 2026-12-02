// Minimal migrator for drizzle-kit generated SQL. Needs only the "postgres" package,
// so it also works inside the YunoHost standalone build.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.env.MIGRATIONS_DIR ?? path.resolve(here, "..", "drizzle");
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.error("DATABASE_URL is not set. On Vercel: Storage tab -> create/connect a Neon (Postgres) database to this project for Production and Preview, then redeploy.");
  process.exit(1);
}
const local = /localhost|127\.0\.0\.1/.test(url) || /sslmode=disable/.test(url);
const sql = postgres(url, { max: 1, ssl: local ? false : "require", onnotice: () => {} });

try {
  await sql`create table if not exists __tl_migrations (tag text primary key, applied_at timestamptz not null default now())`;
  const journal = JSON.parse(fs.readFileSync(path.join(dir, "meta", "_journal.json"), "utf8"));
  const done = new Set((await sql`select tag from __tl_migrations`).map((r) => r.tag));
  let applied = 0;
  for (const { tag } of journal.entries) {
    if (done.has(tag)) continue;
    const file = fs.readFileSync(path.join(dir, `${tag}.sql`), "utf8");
    const statements = file.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
    await sql.begin(async (tx) => {
      for (const st of statements) await tx.unsafe(st);
      await tx`insert into __tl_migrations (tag) values (${tag})`;
    });
    console.log(`applied ${tag}`);
    applied++;
  }
  console.log(applied ? `migrations done (${applied})` : "database up to date");
} catch (e) {
  console.error("migration failed:", e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
