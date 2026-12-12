import { Router } from 'express';
import { z } from 'zod';
import { OXYGEN_UNITS, PROVIDER_CATEGORIES } from '../../constants.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { bloodGroupSchema, coordinatesSchema, objectIdSchema } from '../../validators/common.js';

const empty = { query: z.object({}).optional(), params: z.object({}).optional() };
const idParams = z.object({ resourceId: objectIdSchema });

export function createProviderRouter({ providerService, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.post(
    '/',
    validate(
      z.object({
        body: coordinatesSchema
          .extend({
            category: z.enum(PROVIDER_CATEGORIES),
            name: z.string().trim().min(1).max(160),
            address: z.string().trim().min(1).max(300),
          })
          .strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        statusCode: 201,
        message: 'Provider profile created',
        data: await providerService.register(req.user, req.validated.body),
      });
    }),
  );

  router.get(
    '/me',
    asyncHandler(async (req, res) =>
      sendSuccess(res, { data: await providerService.getMine(req.user) }),
    ),
  );

  router.patch(
    '/me',
    validate(
      z.object({
        body: coordinatesSchema
          .partial()
          .extend({
            name: z.string().trim().min(1).max(160).optional(),
            address: z.string().trim().min(1).max(300).optional(),
          })
          .strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await providerService.updateMine(req.user, req.validated.body) });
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
        data: await providerService.addDocument(req.user, req.validated.body),
      });
    }),
  );

  router.post(
    '/me/resources/blood',
    validate(
      z.object({
        body: z
          .object({
            bloodGroup: bloodGroupSchema,
            availableUnits: z.number().int().min(0),
            expiresAt: z.coerce.date().optional(),
          })
          .strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        statusCode: 201,
        data: await providerService.addBlood(req.user, req.validated.body),
      });
    }),
  );

  router.patch(
    '/me/resources/blood/:resourceId',
    validate(
      z.object({
        body: z
          .object({
            availableUnits: z.number().int().min(0).optional(),
            expiresAt: z.coerce.date().nullable().optional(),
          })
          .strict(),
        query: z.object({}).optional(),
        params: idParams,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await providerService.updateBlood(
          req.user,
          req.validated.params.resourceId,
          req.validated.body,
        ),
      });
    }),
  );

  router.post(
    '/me/resources/oxygen',
    validate(
      z.object({
        body: z
          .object({
            supplyType: z.string().trim().min(1).max(80),
            unit: z.enum(OXYGEN_UNITS),
            availableQuantity: z.number().min(0),
            capacity: z.number().min(0).optional(),
            specifications: z.string().max(500).optional(),
          })
          .strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        statusCode: 201,
        data: await providerService.addOxygen(req.user, req.validated.body),
      });
    }),
  );

  router.patch(
    '/me/resources/oxygen/:resourceId',
    validate(
      z.object({
        body: z
          .object({
            availableQuantity: z.number().min(0).optional(),
            capacity: z.number().min(0).optional(),
            specifications: z.string().max(500).optional(),
          })
          .strict(),
        query: z.object({}).optional(),
        params: idParams,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await providerService.updateOxygen(
          req.user,
          req.validated.params.resourceId,
          req.validated.body,
        ),
      });
    }),
  );

  router.post(
    '/me/resources/icu',
    validate(
      z.object({
        body: z
          .object({
            availableBeds: z.number().int().min(0),
            totalBeds: z.number().int().min(0),
            facilityCapabilities: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
          })
          .strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        statusCode: 201,
        data: await providerService.addIcu(req.user, req.validated.body),
      });
    }),
  );

  router.patch(
    '/me/resources/icu/:resourceId',
    validate(
      z.object({
        body: z
          .object({
            availableBeds: z.number().int().min(0).optional(),
            totalBeds: z.number().int().min(0).optional(),
            facilityCapabilities: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
          })
          .strict(),
        query: z.object({}).optional(),
        params: idParams,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, {
        data: await providerService.updateIcu(
          req.user,
          req.validated.params.resourceId,
          req.validated.body,
        ),
      });
    }),
  );

  return router;
}
