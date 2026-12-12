import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { getDatabaseStatus } from './config/database.js';
import { createOpenApiSpec } from './docs/openapi.js';
import { applyBaselineMiddleware } from './middleware/baseline.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { createHealthController } from './modules/health/health.controller.js';
import { createHealthService } from './modules/health/health.service.js';
import { createRealtime } from './modules/realtime/realtime.js';
import { mountApiRoutes } from './routes.js';

export function createApp({
  config,
  logger,
  healthService,
  otpDelivery,
  redis,
  getRedisStatus,
} = {}) {
  const app = express();
  applyBaselineMiddleware(app, { config, logger });
  const realtime = createRealtime();
  app.set('realtime', realtime);

  const resolvedHealthService =
    healthService ??
    createHealthService({
      getDatabaseStatus,
      getRedisStatus,
    });
  const healthController = createHealthController({ healthService: resolvedHealthService });
  const openApiSpec = createOpenApiSpec();

  const apiRouter = express.Router();
  mountApiRoutes(apiRouter, { config, healthController, otpDelivery, redis, realtime });
  apiRouter.get('/docs/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });
  apiRouter.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use(config.apiPrefix, apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler({ logger }));

  return app;
}
