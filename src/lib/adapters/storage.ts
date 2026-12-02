import fs from "node:fs/promises";
import path from "node:path";

export interface StorageAdapter {
  put(key: string, body: string, contentType?: string): Promise<void>;
  get(key: string): Promise<string | null>;
  del(key: string): Promise<void>;
}

function safeKey(key: string): string {
  const k = key.replace(/\\/g, "/").replace(/^\/+/, "");
  if (k.split("/").some((p) => p === ".." || p === "")) throw new Error(`Invalid storage key: ${key}`);
  return k;
}

export class LocalDiskStorage implements StorageAdapter {
  constructor(private root: string) {}
  private p(key: string) {
    return path.join(this.root, "storage", safeKey(key));
  }
  async put(key: string, body: string) {
    const file = this.p(key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, body, "utf8");
    await fs.rename(tmp, file); // atomic replace
  }
  async get(key: string) {
    try {
      return await fs.readFile(this.p(key), "utf8");
    } catch (e: unknown) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
  async del(key: string) {
    await fs.rm(this.p(key), { force: true });
  }
}

export class VercelBlobStorage implements StorageAdapter {
  async put(key: string, body: string, contentType = "text/html; charset=utf-8") {
    const { put } = await import("@vercel/blob");
    await put(safeKey(key), body, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      cacheControlMaxAge: 60,
    });
  }
  async get(key: string) {
    const { get } = await import("@vercel/blob");
    try {
      const res = await get(safeKey(key), { access: "private", useCache: false });
      if (!res || !("stream" in res) || !res.stream) return null;
      return await new Response(res.stream as ReadableStream).text();
    } catch (e: unknown) {
      if (e instanceof Error && /not ?found/i.test(e.name + e.message)) return null;
      throw e;
    }
  }
  async del(key: string) {
    const { del } = await import("@vercel/blob");
    try {
      await del(safeKey(key));
    } catch (e: unknown) {
      if (!(e instanceof Error && /not ?found/i.test(e.name + e.message))) throw e;
    }
  }
}

let instance: StorageAdapter | null = null;
export function storage(): StorageAdapter {
  if (instance) return instance;
  const target = process.env.DEPLOY_TARGET ?? (process.env.VERCEL ? "vercel" : "local");
  instance = target === "vercel" ? new VercelBlobStorage() : new LocalDiskStorage(path.resolve(process.env.DATA_DIR ?? "./data"));
  return instance;
}
