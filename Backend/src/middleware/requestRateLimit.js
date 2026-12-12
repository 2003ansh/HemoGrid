import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../utils/ApiError.js';

export function createRequestRateLimit(config) {
  return rateLimit({
    windowMs: config.requestCreateWindowSeconds * 1000,
    limit: config.requestCreateLimit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `request:${req.user._id.toString()}`,
    validate: { keyGeneratorIpFallback: false },
    handler: (_req, _res, next) => {
      next(new ApiError(429, 'Too many requests'));
    },
  });
}
