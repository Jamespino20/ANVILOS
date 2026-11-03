/*
 * Capstone cache layer: Upstash Redis REST when configured, in-memory fallback otherwise.
 * No new npm dep — uses fetch to Upstash REST API.
 * Use for: rate-limit counters, dashboard KPIs, product catalog reads.
 * Stock writes must bypass cache and bust keys explicitly.
 */

type CacheEntry = { value: string; expiresAt: number };

const mem = new Map<string, CacheEntry>();
const MEM_MAX = 500;

function memGet(key: string): string | null {
  const e = mem.get(key);
  if (!e) return null;
  if (Date.now() > e.expiresAt) {
    mem.delete(key);
    return null;
  }
  return e.value;
}

function memSet(key: string, value: string, ttlSeconds: number) {
  if (mem.size >= MEM_MAX) {
    const oldest = mem.keys().next().value;
    if (oldest) mem.delete(oldest);
  }
  mem.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

function memDel(key: string) {
  mem.delete(key);
}

function upstashCfg() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

async function upstash(cmd: string[]): Promise<any> {
  const cfg = upstashCfg();
  if (!cfg) throw new Error("upstash not configured");
  const res = await fetch(`${cfg.url}/${cmd.map(encodeURIComponent).join("/")}`, {
    headers: { Authorization: `Bearer ${cfg.token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`upstash ${res.status}`);
  return res.json();
}

export async function cacheGet(key: string): Promise<string | null> {
  const cfg = upstashCfg();
  if (!cfg) return memGet(key);
  try {
    const data = await upstash(["GET", key]);
    return (data?.result as string) ?? null;
  } catch {
    return memGet(key);
  }
}

export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  memSet(key, value, ttlSeconds);
  const cfg = upstashCfg();
  if (!cfg) return;
  try {
    await upstash(["SET", key, value, "EX", String(ttlSeconds)]);
  } catch {
    // fallback already stored in memory
  }
}

export async function cacheDel(key: string): Promise<void> {
  memDel(key);
  const cfg = upstashCfg();
  if (!cfg) return;
  try {
    await upstash(["DEL", key]);
  } catch {
    // ignore
  }
}

export async function cacheIncr(key: string, ttlSeconds: number): Promise<number> {
  const cfg = upstashCfg();
  if (!cfg) {
    const cur = Number(memGet(key) || "0") + 1;
    memSet(key, String(cur), ttlSeconds);
    return cur;
  }
  try {
    const data = await upstash(["INCR", key]);
    const n = Number(data?.result || 1);
    try {
      await upstash(["EXPIRE", key, String(ttlSeconds)]);
    } catch {
      // ignore
    }
    return n;
  } catch {
    const cur = Number(memGet(key) || "0") + 1;
    memSet(key, String(cur), ttlSeconds);
    return cur;
  }
}

export function cacheKeys() {
  return {
    dashboardKpis: (date: string) => `helm:kpis:${date}`,
    products: (q: string) => `helm:products:${q}`,
    rateLimit: (id: string) => `helm:rl:${id}`,
  };
}
