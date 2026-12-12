import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { phoneSchema, objectIdSchema } from '../../validators/common.js';

const requestSchema = z.object({
  body: z
    .object({
      phone: phoneSchema,
      purpose: z.enum(['REGISTER', 'LOGIN']),
    })
    .strict(),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const verifySchema = z.object({
  body: z
    .object({
      phone: phoneSchema,
      purpose: z.enum(['REGISTER', 'LOGIN']),
      otp: z.string().regex(/^\d{6,8}$/),
      name: z.string().trim().min(1).max(120).optional(),
    })
    .strict(),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const refreshSchema = z.object({
  body: z.object({ refreshToken: z.string().min(20) }).strict(),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

export function createAuthRouter({ authService, authenticate }) {
  const router = Router();
  const meta = (req) => ({ ip: req.ip, userAgent: req.get('user-agent') ?? '' });

  router.post(
    '/otp/request',
    validate(requestSchema),
    asyncHandler(async (req, res) => {
      const data = await authService.requestOtp({
        ...req.validated.body,
        ip: req.ip,
        meta: meta(req),
      });
      if (data.accessToken) {
        sendSuccess(res, { message: 'Authentication succeeded', data });
        return;
      }
      sendSuccess(res, { statusCode: 202, message: 'OTP request accepted', data });
    }),
  );

  router.post(
    '/otp/verify',
    validate(verifySchema),
    asyncHandler(async (req, res) => {
      if (req.validated.body.purpose === 'REGISTER' && !req.validated.body.name) {
        throw new ApiError(400, 'Validation failed', [
          { field: 'body.name', message: 'Name is required' },
        ]);
      }
      const data = await authService.verify({ ...req.validated.body, meta: meta(req) });
      sendSuccess(res, { message: 'Authentication succeeded', data });
    }),
  );

  router.post(
    '/refresh',
    validate(refreshSchema),
    asyncHandler(async (req, res) => {
      const data = await authService.refresh(req.validated.body.refreshToken, meta(req));
      sendSuccess(res, { message: 'Token refreshed', data });
    }),
  );

  router.post(
    '/logout',
    validate(refreshSchema),
    asyncHandler(async (req, res) => {
      await authService.logout(req.validated.body.refreshToken);
      sendSuccess(res, { message: 'Logged out', data: {} });
    }),
  );

  router.delete(
    '/sessions/:sessionId',
    authenticate,
    validate(
      z.object({
        body: z.object({}).optional(),
        query: z.object({}).optional(),
        params: z.object({ sessionId: objectIdSchema }),
      }),
    ),
    asyncHandler(async (req, res) => {
      await authService.sessionService.revokeOwned(req.user._id, req.validated.params.sessionId);
      sendSuccess(res, { message: 'Session revoked', data: {} });
    }),
  );

  return router;
}
