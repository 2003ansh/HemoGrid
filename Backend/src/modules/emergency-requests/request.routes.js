import { Router } from 'express';
import { z } from 'zod';
import {
  REQUEST_STATUSES,
  REQUEST_UNIT_FOR_CATEGORY,
  RESOURCE_CATEGORIES,
  URGENCY_LEVELS,
} from '../../constants.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import {
  bloodGroupSchema,
  coordinatesSchema,
  objectIdSchema,
  paginationQuerySchema,
} from '../../validators/common.js';

const idParams = z.object({ requestId: objectIdSchema });

const createBody = coordinatesSchema
  .extend({
    category: z.enum(RESOURCE_CATEGORIES),
    quantity: z.number().int().min(1),
    unit: z.string(),
    bloodGroup: bloodGroupSchema.optional(),
    urgency: z.enum(URGENCY_LEVELS),
    requiredBy: z.coerce.date(),
    expiresAt: z.coerce.date(),
    address: z.string().trim().min(1).max(300),
    description: z.string().max(2000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (!REQUEST_UNIT_FOR_CATEGORY[value.category].includes(value.unit)) {
      context.addIssue({
        code: 'custom',
        path: ['unit'],
        message: 'Unit is not valid for this resource category',
      });
    }
    if (value.category === 'BLOOD' && !value.bloodGroup) {
      context.addIssue({
        code: 'custom',
        path: ['bloodGroup'],
        message: 'Blood group is required',
      });
    }
    if (value.expiresAt <= new Date()) {
      context.addIssue({
        code: 'custom',
        path: ['expiresAt'],
        message: 'Expiration must be in the future',
      });
    }
  });

export function createRequestRouter({
  requestService,
  matchingService,
  allocationService,
  authenticate,
  requestRateLimit,
  config,
}) {
  const router = Router();
  router.use(authenticate);

  router.post(
    '/',
    requestRateLimit,
    validate(
      z.object({
        body: createBody,
        query: z.object({}).optional(),
        params: z.object({}).optional(),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        statusCode: 201,
        message: 'Emergency request created',
        data: await requestService.create(req.user, req.validated.body),
      });
    }),
  );

  router.get(
    '/',
    validate(
      z.object({
        body: z.object({}).optional(),
        query: paginationQuerySchema.extend({
          status: z.enum(REQUEST_STATUSES).optional(),
          category: z.enum(RESOURCE_CATEGORIES).optional(),
          sort: z.enum(['createdAt', 'requiredBy']).optional(),
          direction: z.enum(['asc', 'desc']).optional(),
        }),
        params: z.object({}).optional(),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await requestService.listMine(req.user, req.validated.query) });
    }),
  );

  router.get(
    '/open',
    validate(
      z.object({
        body: z.object({}).optional(),
        query: paginationQuerySchema.extend({
          radiusMeters: z.coerce
            .number()
            .int()
            .min(100)
            .max(config.maxSearchRadiusMeters)
            .default(config.defaultSearchRadiusMeters),
        }),
        params: z.object({}).optional(),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await requestService.listOpenForProvider(req.user, req.validated.query),
      });
    }),
  );

  router.get(
    '/:requestId',
    validate(
      z.object({ body: z.object({}).optional(), query: z.object({}).optional(), params: idParams }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await requestService.getById(req.user, req.validated.params.requestId),
      });
    }),
  );

  router.patch(
    '/:requestId',
    validate(
      z.object({
        body: coordinatesSchema
          .partial()
          .extend({
            quantity: z.number().int().min(1).optional(),
            address: z.string().trim().min(1).max(300).optional(),
            description: z.string().max(2000).optional(),
            requiredBy: z.coerce.date().optional(),
            expiresAt: z.coerce.date().optional(),
          })
          .strict(),
        query: z.object({}).optional(),
        params: idParams,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await requestService.update(
          req.user,
          req.validated.params.requestId,
          req.validated.body,
        ),
      });
    }),
  );

  router.post(
    '/:requestId/cancel',
    validate(
      z.object({
        body: z.object({ reason: z.string().trim().max(500).optional() }).strict(),
        query: z.object({}).optional(),
        params: idParams,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await requestService.cancel(
          req.user,
          req.validated.params.requestId,
          req.validated.body,
        ),
      });
    }),
  );

  router.get(
    '/:requestId/matches',
    validate(
      z.object({
        body: z.object({}).optional(),
        query: z.object({
          radiusMeters: z.coerce
            .number()
            .int()
            .min(100)
            .max(config.maxSearchRadiusMeters)
            .optional(),
        }),
        params: idParams,
      }),
    ),
    asyncHandler(async (req, res) => {
      const radius = req.validated.query.radiusMeters ?? config.defaultSearchRadiusMeters;
      sendSuccess(res, {
        data: await matchingService.match(req.user, req.validated.params.requestId, radius),
      });
    }),
  );

  router.get(
    '/:requestId/fulfillment',
    validate(
      z.object({ body: z.object({}).optional(), query: z.object({}).optional(), params: idParams }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await allocationService.fulfillment(req.user, req.validated.params.requestId),
      });
    }),
  );

  router.post(
    '/:requestId/responses',
    validate(
      z.object({
        body: z
          .object({
            decision: z.enum(['ACCEPT', 'DECLINE']),
            resourceId: objectIdSchema,
            quantity: z.number().int().min(1).optional(),
          })
          .strict()
          .refine((value) => value.decision === 'DECLINE' || value.quantity, {
            path: ['quantity'],
            message: 'Quantity is required to accept',
          }),
        query: z.object({}).optional(),
        params: idParams,
      }),
    ),
    asyncHandler(async (req, res) => {
      const decision = req.validated.body.decision === 'ACCEPT' ? 'ACCEPTED' : 'DECLINED';
      sendSuccess(res, {
        data: await allocationService.respondAsProvider(req.user, req.validated.params.requestId, {
          ...req.validated.body,
          decision,
        }),
      });
    }),
  );

  router.post(
    '/:requestId/donor-responses',
    validate(
      z.object({
        body: z.object({ decision: z.enum(['ACCEPT', 'DECLINE']) }).strict(),
        query: z.object({}).optional(),
        params: idParams,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await allocationService.respondAsDonor(
          req.user,
          req.validated.params.requestId,
          req.validated.body,
        ),
      });
    }),
  );

  return router;
}
