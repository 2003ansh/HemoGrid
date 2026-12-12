import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export function createHealthController({ healthService }) {
  return {
    liveness(_req, res) {
      const data = healthService.getLiveness();
      sendSuccess(res, { message: 'Service is healthy', data });
    },

    readiness(_req, res) {
      const result = healthService.getReadiness();
      if (!result.ready) {
        const errors = [];
        if (!result.database.connected) {
          errors.push({ field: 'database', message: 'Database is not connected' });
        }
        if (result.redis && !result.redis.connected) {
          errors.push({ field: 'redis', message: 'Redis is not connected' });
        }
        throw new ApiError(503, 'Service is not ready', errors);
      }

      sendSuccess(res, {
        message: 'Service is ready',
        data: {
          status: 'ready',
          database: { status: result.database.status },
          ...(result.redis ? { redis: { status: result.redis.status } } : {}),
          timestamp: result.timestamp,
        },
      });
    },
  };
}
