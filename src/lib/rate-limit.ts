import { prisma } from "@/lib/prisma";
import { cacheGet, cacheIncr, cacheKeys } from "@/lib/cache";

export class RateLimitError extends Error {
  constructor() {
    super("Too many requests. Please try again later.");
    this.name = "RateLimitError";
  }
}

export async function checkRateLimit(
  identifier: string,
  maxAttempts: number,
  windowMinutes: number,
) {
  const windowSeconds = windowMinutes * 60;
  const key = cacheKeys().rateLimit(identifier);

  // Fast path: Redis/memory counter (works even if Neon is slow).
  // Falls back to DB below if cache is unavailable.
  try {
    const countRaw = await cacheGet(key);
    if (countRaw === null) {
      await cacheIncr(key, windowSeconds);
      // Prime DB record in background; don't block auth on it.
      prisma.rateLimit.upsert({
        where: { id: identifier },
        create: { id: identifier, attempts: 1, resetAt: new Date(Date.now() + windowSeconds * 1000) },
        update: { attempts: 1, resetAt: new Date(Date.now() + windowSeconds * 1000) },
      }).catch(() => undefined);
      return;
    }
    const count = Number(countRaw);
    if (count >= maxAttempts) throw new RateLimitError();
    await cacheIncr(key, windowSeconds);
    prisma.rateLimit.update({
      where: { id: identifier },
      data: { attempts: { increment: 1 } },
    }).catch(() => undefined);
    return;
  } catch (e) {
    if (e instanceof RateLimitError) throw e;
    // fall through to DB path
  }

  const now = new Date();
  const windowMs = windowMinutes * 60 * 1000;

  const record = await prisma.rateLimit.findUnique({
    where: { id: identifier },
  });

  if (!record || now > record.resetAt) {
    await prisma.rateLimit.upsert({
      where: { id: identifier },
      create: { id: identifier, attempts: 1, resetAt: new Date(now.getTime() + windowMs) },
      update: { attempts: 1, resetAt: new Date(now.getTime() + windowMs) },
    });
    return;
  }

  if (record.attempts >= maxAttempts) {
    throw new RateLimitError();
  }

  await prisma.rateLimit.update({
    where: { id: identifier },
    data: { attempts: { increment: 1 } },
  });
}

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}
