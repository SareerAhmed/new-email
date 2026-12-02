import crypto from "node:crypto";

function key(raw = process.env.APP_ENCRYPTION_KEY): Buffer {
  if (!raw) throw new Error("APP_ENCRYPTION_KEY is not set");
  // Accept base64 (32 bytes) or any string (hashed to 32 bytes)
  const b = Buffer.from(raw, "base64");
  return b.length === 32 ? b : crypto.createHash("sha256").update(raw).digest();
}

export function encrypt(plain: string, rawKey?: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(rawKey), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(":");
}

export function decrypt(payload: string, rawKey?: string): string {
  const [iv, tag, enc] = payload.split(":").map((p) => Buffer.from(p, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", key(rawKey), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

const WORDS = [
  "amber", "river", "falcon", "cedar", "orbit", "maple", "harbor", "pixel", "lunar", "tiger", "violet", "copper",
  "summit", "breeze", "quartz", "willow", "comet", "saffron", "glacier", "meadow", "rocket", "indigo", "canyon", "ember",
  "lotus", "marble", "nectar", "prairie", "raven", "sierra", "thunder", "zephyr",
];
export function generatePassword(): string {
  const w = Array.from({ length: 3 }, () => WORDS[crypto.randomInt(WORDS.length)]);
  return `${w.join("-")}-${crypto.randomInt(10, 99)}`;
}
