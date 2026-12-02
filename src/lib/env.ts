import { z } from "zod";

const schema = z.object({
  DEPLOY_TARGET: z.enum(["local", "vercel", "yunohost"]).default("local"),
  DATABASE_URL: z.string().min(1),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  DATA_DIR: z.string().default("./data"),
  APP_URL: z.string().default("http://localhost:3000"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  APP_ENCRYPTION_KEY: z.string().min(32, "APP_ENCRYPTION_KEY missing (openssl rand -base64 32)"),
  CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters"),
  ADMIN_USERNAME: z.string().default("admin"),
  ADMIN_PASSWORD: z.string().optional(),
  APP_TIMEZONE: z.string().default("Asia/Karachi"),
  INGEST_BATCH_SIZE: z.coerce.number().int().positive().default(200),
});

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const target = process.env.DEPLOY_TARGET ?? (process.env.VERCEL ? "vercel" : "local");
  const parsed = schema.safeParse({ ...process.env, DATABASE_URL: process.env.DATABASE_URL || process.env.POSTGRES_URL, DEPLOY_TARGET: target });
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${msg}`);
  }
  cached = parsed.data;
  return cached;
}
