import "server-only"

import { createHash } from "node:crypto"
import { prisma } from "@/lib/prisma"

type RateLimitEntry = {
  count: number
  resetAt: number
}

const MAX_STORE_SIZE = 10_000
const globalForRateLimit = globalThis as typeof globalThis & {
  ghdmRateLimitStore?: Map<string, RateLimitEntry>
}
const store = globalForRateLimit.ghdmRateLimitStore ?? new Map<string, RateLimitEntry>()
globalForRateLimit.ghdmRateLimitStore = store

function pruneExpired(now: number): void {
  if (store.size < MAX_STORE_SIZE) return
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key)
    }
  }
  // If still full, evict oldest entries to cap memory.
  if (store.size >= MAX_STORE_SIZE) {
    const excess = store.size - Math.floor(MAX_STORE_SIZE * 0.8)
    let removed = 0
    for (const key of store.keys()) {
      store.delete(key)
      removed += 1
      if (removed >= excess) break
    }
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  if (forwarded) return forwarded.slice(0, 128)
  const realIp = headers.get("x-real-ip")?.trim()
  if (realIp) return realIp.slice(0, 128)
  return "unknown"
}

export function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number }
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now()
  pruneExpired(now)

  const current = store.get(key)
  if (!current || current.resetAt <= now) {
    const resetAt = now + options.windowMs
    store.set(key, { count: 1, resetAt })
    return { allowed: true, remaining: Math.max(0, options.limit - 1), resetAt }
  }

  if (current.count >= options.limit) {
    return { allowed: false, remaining: 0, resetAt: current.resetAt }
  }

  current.count += 1
  return {
    allowed: true,
    remaining: Math.max(0, options.limit - current.count),
    resetAt: current.resetAt,
  }
}

function bucketKey(key: string): string {
  return createHash("sha256").update(key).digest("hex")
}

/**
 * Uses PostgreSQL when configured so limits are shared across serverless
 * instances. The bounded in-memory limiter remains a safe local fallback for
 * development and for deployments that have not applied the additive table
 * migration yet.
 */
export async function checkDistributedRateLimit(
  key: string,
  options: { limit: number; windowMs: number }
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  if (!process.env.DATABASE_URL?.trim()) return checkRateLimit(key, options)

  try {
    const hashedKey = bucketKey(key)
    const rows = await prisma.$queryRaw<Array<{ count: number; resetAt: Date }>>`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt", "updatedAt")
      VALUES (${hashedKey}, 1, NOW() + (${options.windowMs} * INTERVAL '1 millisecond'), NOW())
      ON CONFLICT ("key") DO UPDATE
      SET
        "count" = CASE
          WHEN "RateLimitBucket"."resetAt" <= NOW() THEN 1
          ELSE "RateLimitBucket"."count" + 1
        END,
        "resetAt" = CASE
          WHEN "RateLimitBucket"."resetAt" <= NOW()
            THEN NOW() + (${options.windowMs} * INTERVAL '1 millisecond')
          ELSE "RateLimitBucket"."resetAt"
        END,
        "updatedAt" = NOW()
      RETURNING "count", "resetAt"
    `
    const row = rows[0]
    if (!row) return checkRateLimit(key, options)
    return {
      allowed: row.count <= options.limit,
      remaining: Math.max(0, options.limit - row.count),
      resetAt: row.resetAt.getTime(),
    }
  } catch (error) {
    // A missing, not-yet-applied additive migration must not break local work;
    // retain bounded protection and surface the operational issue in logs.
    console.error("Distributed rate limit unavailable; using local fallback.", error)
    return checkRateLimit(key, options)
  }
}
