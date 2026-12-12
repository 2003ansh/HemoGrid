import { Router } from 'express';
import { z } from 'zod';
import { HOSPITAL_RESOURCE_TYPES } from '../../constants.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { objectIdSchema } from '../../validators/common.js';

const empty = { query: z.object({}).optional(), params: z.object({}).optional() };
const count = z.number().int().min(0);
const availabilityBody = z
  .object({
    icuAvailable: count,
    icuTotal: count,
    wardAvailable: count,
    wardTotal: count,
    oxygenCylinders: count,
    oxygenLiters: count,
  })
  .strict();

export function createHospitalRouter({ hospitalService, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/availability',
    asyncHandler(async (_req, res) => {
      sendSuccess(res, { data: await hospitalService.listAvailability() });
    }),
  );

  router.get(
    '/me/availability',
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await hospitalService.mine(req.user) });
    }),
  );

  router.put(
    '/me/availability',
    validate(z.object({ body: availabilityBody, ...empty })),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await hospitalService.publish(req.user, req.validated.body),
      });
    }),
  );

  router.get(
    '/requests',
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await hospitalService.listMine(req.user) });
    }),
  );

  router.get(
    '/requests/incoming',
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await hospitalService.listIncoming(req.user) });
    }),
  );

  router.post(
    '/requests',
    validate(
      z.object({
        body: z
          .object({
            providerId: objectIdSchema,
            resourceType: z.enum(HOSPITAL_RESOURCE_TYPES),
            quantity: z.number().int().min(1),
            unit: z.string().trim().min(1),
            note: z.string().trim().max(500).optional(),
          })
          .strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        statusCode: 201,
        message: 'Hospital request created',
        data: await hospitalService.createRequest(req.user, req.validated.body),
      });
    }),
  );

  router.post(
    '/requests/:requestId/decision',
    validate(
      z.object({
        body: z
          .object({
            decision: z.enum(['ACCEPT', 'REJECT', 'COMPLETE']),
            reason: z.string().trim().max(500).optional(),
          })
          .strict(),
        query: z.object({}).optional(),
        params: z.object({ requestId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await hospitalService.decide(req.user, req.validated.params.requestId, req.validated.body),
      });
    }),
  );

  router.post(
    '/requests/:requestId/cancel',
    validate(
      z.object({
        body: z.object({}).optional(),
        query: z.object({}).optional(),
        params: z.object({ requestId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await hospitalService.cancel(req.user, req.validated.params.requestId),
      });
    }),
  );

  return router;
}
