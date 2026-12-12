import { Router } from 'express';
import { z } from 'zod';
import { ACCOUNT_STATUSES, ADMIN_ROLES, ROLES, VERIFICATION_STATUSES } from '../../constants.js';
import { authorize } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { objectIdSchema, paginationQuerySchema } from '../../validators/common.js';

const reviewDecisions = VERIFICATION_STATUSES.filter((status) => status !== 'PENDING');

export function createAdminRouter({ adminService, authenticate }) {
  const router = Router();
  router.use(authenticate, authorize(...ADMIN_ROLES));

  router.get(
    '/users',
    validate(
      z.object({
        body: z.object({}).optional(),
        query: paginationQuerySchema.extend({
          role: z.enum(ROLES).optional(),
          status: z.enum(ACCOUNT_STATUSES).optional(),
        }),
        params: z.object({}).optional(),
      }),
    ),
    asyncHandler(async (req, res) =>
      sendSuccess(res, { data: await adminService.listUsers(req.validated.query) }),
    ),
  );

  router.patch(
    '/users/:userId/role',
    validate(
      z.object({
        body: z.object({ role: z.enum(ROLES), reason: z.string().trim().min(1).max(500) }).strict(),
        query: z.object({}).optional(),
        params: z.object({ userId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await adminService.changeRole(
          req.user,
          req.validated.params.userId,
          req.validated.body,
        ),
      });
    }),
  );

  router.post(
    '/users/:userId/deactivate',
    validate(
      z.object({
        body: z.object({ reason: z.string().trim().min(1).max(500) }).strict(),
        query: z.object({}).optional(),
        params: z.object({ userId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await adminService.deactivateUser(
          req.user,
          req.validated.params.userId,
          req.validated.body,
        ),
      });
    }),
  );

  router.post(
    '/donors/:donorId/verification',
    validate(
      z.object({
        body: z
          .object({ decision: z.enum(reviewDecisions), reason: z.string().trim().min(1).max(500) })
          .strict(),
        query: z.object({}).optional(),
        params: z.object({ donorId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await adminService.reviewDonor(
          req.user,
          req.validated.params.donorId,
          req.validated.body,
        ),
      });
    }),
  );

  router.post(
    '/providers/:providerId/verification',
    validate(
      z.object({
        body: z
          .object({ decision: z.enum(reviewDecisions), reason: z.string().trim().min(1).max(500) })
          .strict(),
        query: z.object({}).optional(),
        params: z.object({ providerId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await adminService.reviewProvider(
          req.user,
          req.validated.params.providerId,
          req.validated.body,
        ),
      });
    }),
  );

  router.post(
    '/providers/:providerId/suspend',
    validate(
      z.object({
        body: z.object({ reason: z.string().trim().min(1).max(500) }).strict(),
        query: z.object({}).optional(),
        params: z.object({ providerId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await adminService.suspendProvider(
          req.user,
          req.validated.params.providerId,
          req.validated.body,
        ),
      });
    }),
  );

  router.post(
    '/requests/:requestId/cancel',
    validate(
      z.object({
        body: z.object({ reason: z.string().trim().min(1).max(500) }).strict(),
        query: z.object({}).optional(),
        params: z.object({ requestId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await adminService.cancelRequest(
          req.user,
          req.validated.params.requestId,
          req.validated.body,
        ),
      });
    }),
  );

  router.get(
    '/resources',
    asyncHandler(async (_req, res) =>
      sendSuccess(res, { data: await adminService.resourceSummary() }),
    ),
  );

  router.get(
    '/audit-logs',
    validate(
      z.object({
        body: z.object({}).optional(),
        query: paginationQuerySchema,
        params: z.object({}).optional(),
      }),
    ),
    asyncHandler(async (req, res) =>
      sendSuccess(res, { data: await adminService.listAudit(req.validated.query) }),
    ),
  );

  return router;
}
