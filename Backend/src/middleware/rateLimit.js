import rateLimiterFlexible from 'rate-limiter-flexible';
import { ApiError } from '../utils/ApiError.js';

const { RateLimiterMemory, RateLimiterRedis } = rateLimiterFlexible;

export function createMemoryLimiter({ points, duration }) {
  return new RateLimiterMemory({ points, duration });
}

export function createDistributedLimiter({ points, duration, redis, keyPrefix }) {
  if (redis) {
    return new RateLimiterRedis({ storeClient: redis, points, duration, keyPrefix });
  }
  return new RateLimiterMemory({ points, duration });
}

export async function consumeLimit(limiter, key) {
  try {
    await limiter.consume(key);
  } catch (error) {
    if (error && typeof error.msBeforeNext === 'number') {
      throw new ApiError(429, 'Too many requests');
    }
    throw error;
  }
}
