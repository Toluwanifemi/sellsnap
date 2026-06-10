const VERIFICATION_CACHE_TTL_MS = 60_000;

let redisCache: Awaited<ReturnType<typeof import('@upstash/redis').Redis['fromEnv']>> | null = null;

async function initRedis() {
  if (!redisCache && process.env.UPSTASH_REDIS_REST_URL) {
    try {
      const { Redis } = await import('@upstash/redis');
      redisCache = Redis.fromEnv();
    } catch {
      redisCache = null;
    }
  }
  return redisCache;
}

export async function getCachedVerification(txRef: string): Promise<string | null> {
  const redis = await initRedis();
  if (redis) {
    try {
      return await redis.get<string>(`verify_cache:${txRef}`);
    } catch {
      return null;
    }
  }
  return null;
}

export async function setCachedVerification(txRef: string, status: string): Promise<void> {
  const redis = await initRedis();
  if (redis) {
    try {
      await redis.set(`verify_cache:${txRef}`, status, { ex: VERIFICATION_CACHE_TTL_MS / 1000 });
    } catch {
      // Cache failure is non-critical
    }
  }
}
