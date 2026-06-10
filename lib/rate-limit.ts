// NOTE: Do NOT import @upstash/ratelimit or @upstash/redis at the top level.
// Those packages read UPSTASH_REDIS_REST_URL from the environment at import time
// and will throw if the variable is not set — crashing the entire route module.
// All Upstash usage is lazy-loaded inside getRedisRatelimit() below.

type RateLimitConfig = {
  windowMs: number;
  maxRequests: number;
};

const inMemoryStore = new Map<string, { count: number; resetTime: number }>();

// Lazily initialised — only created when UPSTASH_REDIS_REST_URL is present.
let redisRatelimit: import('@upstash/ratelimit').Ratelimit | null = null;

async function getRedisRatelimit(
  config: RateLimitConfig
): Promise<import('@upstash/ratelimit').Ratelimit> {
  if (!redisRatelimit) {
    // Dynamic imports keep these modules out of the module graph when not needed.
    const { Ratelimit } = await import('@upstash/ratelimit');
    const { Redis } = await import('@upstash/redis');
    const redis = Redis.fromEnv();
    redisRatelimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(config.maxRequests, `${config.windowMs}ms`),
      analytics: true,
      prefix: 'ratelimit',
    });
  }
  return redisRatelimit;
}

function inMemoryRatelimit(key: string, config: RateLimitConfig): boolean {
  const now = Date.now();
  const record = inMemoryStore.get(key);

  if (!record || now > record.resetTime) {
    inMemoryStore.set(key, { count: 1, resetTime: now + config.windowMs });
    return true;
  }

  if (record.count >= config.maxRequests) {
    return false;
  }

  record.count++;
  return true;
}

export async function rateLimit(key: string, config: RateLimitConfig): Promise<boolean> {
  if (process.env.UPSTASH_REDIS_REST_URL) {
    try {
      const ratelimit = await getRedisRatelimit(config);
      const { success } = await ratelimit.limit(key);
      return success;
    } catch {
      // Redis unavailable — fall back to in-memory
      return inMemoryRatelimit(key, config);
    }
  }

  return inMemoryRatelimit(key, config);
}
