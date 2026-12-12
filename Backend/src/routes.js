import { createDistributedLimiter } from './middleware/rateLimit.js';
import { createRequestRateLimit } from './middleware/requestRateLimit.js';
import { createAuthenticate } from './middleware/authenticate.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { createAdminService } from './modules/admin/admin.service.js';
import { createAllocationService } from './modules/allocations/allocation.service.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createOtpDelivery } from './modules/auth/otp-delivery.js';
import { createDonorRouter } from './modules/donors/donor.routes.js';
import { createDonorService } from './modules/donors/donor.service.js';
import { createRequestRouter } from './modules/emergency-requests/request.routes.js';
import { createRequestService } from './modules/emergency-requests/request.service.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createHospitalRouter } from './modules/hospitals/hospital.routes.js';
import { createHospitalService } from './modules/hospitals/hospital.service.js';
import { createMatchingService } from './modules/matching/matching.service.js';
import { createProviderRouter } from './modules/providers/provider.routes.js';
import { createProviderService } from './modules/providers/provider.service.js';
import { createUserRouter } from './modules/users/user.routes.js';
import { createUserService } from './modules/users/user.service.js';

export function mountApiRoutes(
  apiRouter,
  { config, healthController, otpDelivery, redis, realtime },
) {
  const delivery = otpDelivery ?? createOtpDelivery(config);
  const phoneLimiter = createDistributedLimiter({
    points: config.otpPhoneLimit,
    duration: config.otpLimitWindowSeconds,
    redis,
    keyPrefix: 'otp-phone',
  });
  const ipLimiter = createDistributedLimiter({
    points: config.otpIpLimit,
    duration: config.otpLimitWindowSeconds,
    redis,
    keyPrefix: 'otp-ip',
  });
  const authService = createAuthService({ config, otpDelivery: delivery, phoneLimiter, ipLimiter });
  const userService = createUserService({ authService });
  const donorService = createDonorService({ realtime });
  const providerService = createProviderService({ realtime });
  const requestService = createRequestService({ realtime });
  const matchingService = createMatchingService({ requestService, realtime });
  const allocationService = createAllocationService({ requestService, realtime });
  const adminService = createAdminService({
    requestService,
    sessionService: authService.sessionService,
    realtime,
  });
  const authenticate = createAuthenticate(config);

  apiRouter.use(createHealthRouter(healthController));
  apiRouter.use('/auth', createAuthRouter({ authService, authenticate }));
  apiRouter.use('/users', createUserRouter({ userService, authenticate }));
  apiRouter.use('/donors', createDonorRouter({ donorService, authenticate }));
  apiRouter.use('/providers', createProviderRouter({ providerService, authenticate }));
  apiRouter.use(
    '/emergency-requests',
    createRequestRouter({
      requestService,
      matchingService,
      allocationService,
      authenticate,
      requestRateLimit: createRequestRateLimit(config),
      config,
    }),
  );
  apiRouter.use('/admin', createAdminRouter({ adminService, authenticate }));
  apiRouter.use('/hospitals', createHospitalRouter({ hospitalService: createHospitalService(), authenticate }));
}
