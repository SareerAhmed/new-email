import { describe, it, expect } from "vitest";
import { encrypt, decrypt, generatePassword, safeEqual } from "@/lib/crypto";
import { deviceInfo, truncateIp } from "@/lib/services/access-log";
import { geoFromVercelHeaders, clientIp } from "@/lib/adapters/geo";
import { LocalDiskStorage } from "@/lib/adapters/storage";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const key = Buffer.alloc(32, 7).toString("base64");
describe("crypto", () => {
  it("round-trips and detects tampering", () => {
    const e = encrypt("app-password", key);
    expect(decrypt(e, key)).toBe("app-password");
    const [iv, tag, c] = e.split(":");
    expect(() => decrypt([iv, tag, Buffer.from("zz").toString("base64") + c].join(":"), key)).toThrow();
  });
  it("helpers", () => {
    expect(generatePassword()).toMatch(/^[a-z]+-[a-z]+-[a-z]+-\d{2}$/);
    expect(safeEqual("a", "a")).toBe(true);
    expect(safeEqual("a", "b")).toBe(false);
  });
});
describe("visitor info", () => {
  it("device types", () => {
    expect(deviceInfo("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Safari/604.1").deviceType).toBe("mobile");
    expect(deviceInfo("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36").deviceType).toBe("desktop");
    expect(deviceInfo("WhatsApp/2.23.20.0").deviceType).toBe("bot");
    expect(deviceInfo("Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)").deviceType).toBe("tablet");
  });
  it("ip + geo headers", () => {
    const h = new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1", "x-vercel-ip-country": "PK", "x-vercel-ip-city": "Islamabad", "x-vercel-ip-country-region": "IS" });
    expect(clientIp(h)).toBe("203.0.113.9");
    expect(geoFromVercelHeaders(h)).toMatchObject({ country: "PK", city: "Islamabad" });
    expect(truncateIp("203.0.113.9")).toBe("203.0.113.0");
  });
});
describe("LocalDiskStorage", () => {
  it("put/get/del and rejects traversal", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tl-"));
    const s = new LocalDiskStorage(dir);
    await s.put("a/b.html", "hi");
    expect(await s.get("a/b.html")).toBe("hi");
    await s.del("a/b.html");
    expect(await s.get("a/b.html")).toBeNull();
    await expect(s.put("../x", "no")).rejects.toThrow();
  });
});
