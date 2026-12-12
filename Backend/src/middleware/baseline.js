import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { createCorsOptions, rejectDisallowedOrigin } from './corsPolicy.js';
import { createRequestLogger } from './requestLogger.js';

export function applyBaselineMiddleware(app, { config, logger }) {
  app.disable('x-powered-by');
  app.set('query parser', 'simple');

  app.use((req, res, next) => {
    const docsPath = `${config.apiPrefix}/docs`;
    const isDocsRoute = req.path === docsPath || req.path.startsWith(`${docsPath}/`);
    const helmetMiddleware = isDocsRoute ? helmet({ contentSecurityPolicy: false }) : helmet();
    helmetMiddleware(req, res, next);
  });

  app.use(rejectDisallowedOrigin(config.corsOrigins));
  app.use(cors(createCorsOptions(config.corsOrigins)));
  app.use(express.json({ limit: config.requestBodyLimit }));
  app.use(express.urlencoded({ extended: false, limit: config.requestBodyLimit }));
  app.use(createRequestLogger(logger));
}
