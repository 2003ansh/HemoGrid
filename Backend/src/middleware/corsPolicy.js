import { ApiError } from '../utils/ApiError.js';

export function createCorsOptions(corsOrigins) {
  return {
    origin(origin, callback) {
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  };
}

export function rejectDisallowedOrigin(corsOrigins) {
  return (req, _res, next) => {
    const origin = req.get('origin');
    if (!origin || corsOrigins.includes(origin)) {
      next();
      return;
    }
    next(new ApiError(403, 'Origin not allowed'));
  };
}
