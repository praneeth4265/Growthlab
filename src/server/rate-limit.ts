import { prisma } from './db';
import { ServiceError } from './http-errors';

const CLEANUP_AFTER_MS = 2 * 86_400_000;

/**
 * Fixed-window counter stored in the database, so limits hold across
 * serverless instances. Returns whether this request is allowed.
 */
export async function hitRateLimit(key: string, limit: number, windowSeconds: number, now = new Date()) {
  const windowMs = windowSeconds * 1000;
  return prisma.$transaction(async tx => {
    const row = await tx.rateLimit.findUnique({ where: { key } });
    if (!row || now.getTime() - row.windowStart.getTime() >= windowMs) {
      await tx.rateLimit.upsert({ where: { key }, create: { key, windowStart: now, count: 1 }, update: { windowStart: now, count: 1 } });
      // Old windows are useless; clear them while we are here.
      await tx.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(now.getTime() - CLEANUP_AFTER_MS) } } });
      return { ok: true as const };
    }
    if (row.count >= limit) {
      return { ok: false as const, retryAfterSeconds: Math.ceil((row.windowStart.getTime() + windowMs - now.getTime()) / 1000) };
    }
    await tx.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
    return { ok: true as const };
  });
}

/** Throw a 429 when the limit is reached. */
export async function enforceRateLimit(key: string, limit: number, windowSeconds: number) {
  const result = await hitRateLimit(key, limit, windowSeconds);
  if (!result.ok) {
    const minutes = Math.max(1, Math.ceil(result.retryAfterSeconds / 60));
    throw new ServiceError('RATE_LIMITED', 429, `Too many requests. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`);
  }
}
