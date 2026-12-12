import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { bloodGroupSchema } from '../../validators/common.js';

const empty = { query: z.object({}).optional(), params: z.object({}).optional() };
const optionalCoordinates = {
  longitude: z.number().gte(-180).lte(180).optional(),
  latitude: z.number().gte(-90).lte(90).optional(),
};

function requireBothCoordinates(value, context) {
  const hasLongitude = value.longitude !== undefined;
  const hasLatitude = value.latitude !== undefined;
  if (hasLongitude !== hasLatitude) {
    context.addIssue({
      code: 'custom',
      path: ['latitude'],
      message: 'Longitude and latitude must be sent together',
    });
  }
}

export function createDonorRouter({ donorService, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.post(
    '/',
    validate(
      z.object({
        body: z
          .object({
            bloodGroup: bloodGroupSchema,
            available: z.boolean().optional(),
            lastDonationDate: z.coerce.date().optional(),
            ...optionalCoordinates,
          })
          .strict()
          .superRefine(requireBothCoordinates),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        statusCode: 201,
        message: 'Donor profile created',
        data: await donorService.register(req.user, req.validated.body),
      });
    }),
  );

  router.get(
    '/me',
    asyncHandler(async (req, res) =>
      sendSuccess(res, { data: await donorService.getMine(req.user) }),
    ),
  );

  router.patch(
    '/me',
    validate(
      z.object({
        body: z
          .object({
            bloodGroup: bloodGroupSchema.optional(),
            lastDonationDate: z.coerce.date().nullable().optional(),
            ...optionalCoordinates,
          })
          .strict()
          .superRefine(requireBothCoordinates),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await donorService.updateMine(req.user, req.validated.body) });
    }),
  );

  router.patch(
    '/me/availability',
    validate(z.object({ body: z.object({ available: z.boolean() }).strict(), ...empty })),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await donorService.updateAvailability(req.user, req.validated.body),
      });
    }),
  );

  router.post(
    '/me/verification-documents',
    validate(
      z.object({
        body: z
          .object({
            documentType: z.string().trim().min(1).max(80),
            originalName: z.string().trim().min(1).max(200),
          })
          .strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        statusCode: 201,
        message: 'Verification document metadata stored. File storage is not enabled.',
        data: await donorService.addDocument(req.user, req.validated.body),
      });
    }),
  );

  router.get(
    '/me/eligibility',
    asyncHandler(async (req, res) =>
      sendSuccess(res, { data: await donorService.eligibility(req.user) }),
    ),
  );

  return router;
}
