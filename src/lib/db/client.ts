import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __tl_sql?: postgres.Sql; __tl_db?: DB };

export function sqlClient(): postgres.Sql {
  if (!g.__tl_sql) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    const local = /localhost|127\.0\.0\.1/.test(url);
    g.__tl_sql = postgres(url, {
      max: process.env.VERCEL ? 3 : 10,
      ssl: local || /sslmode=disable/.test(url) ? false : "require",
      prepare: false,
      onnotice: () => {},
    });
  }
  return g.__tl_sql;
}

export function db(): DB {
  if (!g.__tl_db) g.__tl_db = drizzle(sqlClient(), { schema });
  return g.__tl_db;
}

export { schema };
