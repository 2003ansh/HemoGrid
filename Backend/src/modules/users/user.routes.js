import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { coordinatesSchema, objectIdSchema, phoneSchema } from '../../validators/common.js';

const empty = { query: z.object({}).optional(), params: z.object({}).optional() };

export function createUserRouter({ userService, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/me',
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: userService.getMe(req.user) });
    }),
  );

  router.get(
    '/me/status',
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: { status: req.user.status } });
    }),
  );

  router.patch(
    '/me',
    validate(
      z.object({ body: z.object({ name: z.string().trim().min(1).max(120) }).strict(), ...empty }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await userService.updateProfile(req.user, req.validated.body) });
    }),
  );

  router.post(
    '/me/contact/otp',
    validate(z.object({ body: z.object({ phone: phoneSchema }).strict(), ...empty })),
    asyncHandler(async (req, res) => {
      const data = await userService.requestPhoneChange(req.user, {
        ...req.validated.body,
        ip: req.ip,
      });
      sendSuccess(res, { statusCode: 202, message: 'OTP request accepted', data });
    }),
  );

  router.patch(
    '/me/contact',
    validate(
      z.object({
        body: z
          .object({
            email: z.string().email().optional(),
            phone: phoneSchema.optional(),
            otp: z
              .string()
              .regex(/^\d{6,8}$/)
              .optional(),
          })
          .strict()
          .refine((value) => !value.phone || value.otp, {
            path: ['otp'],
            message: 'OTP is required to change phone',
          }),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await userService.updateContact(req.user, req.validated.body) });
    }),
  );

  router.patch(
    '/me/location',
    validate(
      z.object({
        body: coordinatesSchema.extend({ address: z.string().max(300).optional() }).strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await userService.updateLocation(req.user, req.validated.body) });
    }),
  );

  router.patch(
    '/me/privacy',
    validate(
      z.object({
        body: z
          .object({
            sharePhoneWithProviders: z.boolean().optional(),
            appearInDonorSearch: z.boolean().optional(),
          })
          .strict(),
        ...empty,
      }),
    ),
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await userService.updatePrivacy(req.user, req.validated.body) });
    }),
  );

  router.post(
    '/me/deactivate',
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await userService.deactivate(req.user) });
    }),
  );

  router.get(
    '/me/sessions',
    asyncHandler(async (req, res) => {
      sendSuccess(res, { data: await userService.listSessions(req.user) });
    }),
  );

  router.delete(
    '/me/sessions/:sessionId',
    validate(
      z.object({
        body: z.object({}).optional(),
        query: z.object({}).optional(),
        params: z.object({ sessionId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      await userService.revokeSession(req.user, req.validated.params.sessionId);
      sendSuccess(res, { message: 'Session revoked', data: {} });
    }),
  );

  return router;
}
