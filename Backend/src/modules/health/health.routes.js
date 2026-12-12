import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';

export function createHealthRouter(healthController) {
  const router = Router();
  router.get('/health', asyncHandler(healthController.liveness));
  router.get('/ready', asyncHandler(healthController.readiness));
  return router;
}
