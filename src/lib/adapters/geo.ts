import path from "node:path";
import fs from "node:fs";

export interface GeoInfo {
  country?: string | null;
  region?: string | null;
  city?: string | null;
  latitude?: string | null;
  longitude?: string | null;
}

type HeaderGetter = { get(name: string): string | null };

export function clientIp(h: HeaderGetter): string | null {
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return h.get("x-real-ip") ?? null;
}

function dec(v: string | null): string | null {
  if (!v) return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/** Vercel injects geo headers on every request. */
export function geoFromVercelHeaders(h: HeaderGetter): GeoInfo | null {
  const country = h.get("x-vercel-ip-country");
  if (!country) return null;
  return {
    country,
    region: dec(h.get("x-vercel-ip-country-region")),
    city: dec(h.get("x-vercel-ip-city")),
    latitude: h.get("x-vercel-ip-latitude"),
    longitude: h.get("x-vercel-ip-longitude"),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let reader: any | null | undefined;
async function maxmindReader() {
  if (reader !== undefined) return reader;
  const file = path.resolve(process.env.DATA_DIR ?? "./data", "geo", "GeoLite2-City.mmdb");
  if (!fs.existsSync(file)) return (reader = null);
  try {
    const maxmind = await import("maxmind");
    reader = await maxmind.open(file);
  } catch {
    reader = null;
  }
  return reader;
}

export async function lookupGeo(h: HeaderGetter, ip: string | null): Promise<GeoInfo> {
  const fromHeaders = geoFromVercelHeaders(h);
  if (fromHeaders) return fromHeaders;
  if (!ip) return {};
  const r = await maxmindReader();
  if (!r) return {};
  try {
    const res = r.get(ip);
    if (!res) return {};
    return {
      country: res.country?.iso_code ?? null,
      region: res.subdivisions?.[0]?.names?.en ?? null,
      city: res.city?.names?.en ?? null,
      latitude: res.location?.latitude != null ? String(res.location.latitude) : null,
      longitude: res.location?.longitude != null ? String(res.location.longitude) : null,
    };
  } catch {
    return {};
  }
}
