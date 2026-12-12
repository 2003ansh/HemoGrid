const PREFIX = 'cache:';

export function createCache(redis) {
  return {
    async get(key) {
      const raw = await redis.get(`${PREFIX}${key}`);
      if (raw == null) {
        return null;
      }
      return JSON.parse(raw);
    },

    async set(key, value, ttlSeconds) {
      await redis.set(`${PREFIX}${key}`, JSON.stringify(value), 'EX', ttlSeconds);
    },

    async invalidate(key) {
      await redis.del(`${PREFIX}${key}`);
    },
  };
}
