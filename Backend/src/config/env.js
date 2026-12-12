import { URL } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const API_PREFIX = '/api/v1';

const nodeEnvSchema = z.enum(['development', 'test', 'production']);
const logLevelSchema = z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);

function emptyToUndefined(value) {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

const envSchema = z.object({
  NODE_ENV: z.preprocess(emptyToUndefined, nodeEnvSchema.default('development')),
  PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).max(65535).default(3000)),
  MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
  CORS_ORIGINS: z.string().trim().min(1, 'CORS_ORIGINS is required'),
  LOG_LEVEL: z.preprocess(emptyToUndefined, logLevelSchema.default('info')),
  REQUEST_BODY_LIMIT: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(/^\d+(b|kb|mb)$/i, 'REQUEST_BODY_LIMIT must look like 100kb')
      .default('100kb'),
  ),
  SHUTDOWN_TIMEOUT_MS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1000).max(120000).default(10000),
  ),
  DB_NAME: z.preprocess(emptyToUndefined, z.string().trim().min(1).default('Hemo_Grid')),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  OTP_PEPPER: z.string().min(32, 'OTP_PEPPER must be at least 32 characters'),
  JWT_ACCESS_TTL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d+[smhd]$/, 'JWT_ACCESS_TTL must look like 15m')
      .default('15m'),
  ),
  JWT_REFRESH_TTL_DAYS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(365).default(30),
  ),
  OTP_TTL_SECONDS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(30).max(1800).default(300),
  ),
  OTP_LENGTH: z.preprocess(emptyToUndefined, z.coerce.number().int().min(6).max(8).default(6)),
  OTP_MAX_ATTEMPTS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(10).default(5),
  ),
  OTP_RESEND_COOLDOWN_SECONDS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(30).max(600).default(60),
  ),
  OTP_DELIVERY: z.preprocess(emptyToUndefined, z.enum(['file', 'disabled', 'sms']).optional()),
  FAST2SMS_API_KEY: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  FAST2SMS_API_URL: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  REDIS_URL: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  BCRYPT_ROUNDS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(4).max(15).default(12)),
  OTP_PHONE_LIMIT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(1000).default(5),
  ),
  OTP_IP_LIMIT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(1000).default(20),
  ),
  OTP_LIMIT_WINDOW_SECONDS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(60).max(86400).default(900),
  ),
  REQUEST_CREATE_LIMIT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(1000).default(20),
  ),
  REQUEST_CREATE_WINDOW_SECONDS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(60).max(86400).default(3600),
  ),
  DEFAULT_SEARCH_RADIUS_METERS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(100).max(50000).default(10000),
  ),
  MAX_SEARCH_RADIUS_METERS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(100).max(100000).default(50000),
  ),
});

function applyTestDefaults(source) {
  if ((source.NODE_ENV || 'development') !== 'test') {
    return source;
  }

  source.JWT_ACCESS_SECRET ??= 'test-access-secret-0123456789abcdef';
  source.JWT_REFRESH_SECRET ??= 'test-refresh-secret-0123456789abcdef';
  source.OTP_PEPPER ??= 'test-otp-pepper-0123456789abcdef';
  source.BCRYPT_ROUNDS ??= '4';
  source.OTP_PHONE_LIMIT ??= '1000';
  source.OTP_IP_LIMIT ??= '1000';
  source.REQUEST_CREATE_LIMIT ??= '1000';
  return source;
}

export function extractDatabaseName(uri) {
  const withoutQuery = uri.split('?')[0];
  const schemeIndex = withoutQuery.indexOf('://');
  if (schemeIndex === -1) {
    return '';
  }

  const pathStart = withoutQuery.indexOf('/', schemeIndex + 3);
  if (pathStart === -1 || pathStart === withoutQuery.length - 1) {
    return '';
  }

  return decodeURIComponent(withoutQuery.slice(pathStart + 1));
}

function parseCorsOrigins(value) {
  const origins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    throw new Error(
      'Invalid environment configuration: CORS_ORIGINS must list at least one origin',
    );
  }

  for (const origin of origins) {
    if (origin === '*') {
      throw new Error('Invalid environment configuration: CORS_ORIGINS cannot contain *');
    }

    let url;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(
        `Invalid environment configuration: CORS_ORIGINS contains an invalid origin "${origin}"`,
      );
    }

    if (url.origin !== origin) {
      throw new Error(
        `Invalid environment configuration: CORS origin must be scheme and host only: "${origin}"`,
      );
    }
  }

  return origins;
}

const FAST2SMS_OTP_URL = 'https://www.fast2sms.com/dev/bulkV2';

function normalizeFast2SmsEnv(source) {
  if (!source.FAST2SMS_API_KEY && source.fast2sms_api_key) {
    source.FAST2SMS_API_KEY = String(source.fast2sms_api_key).trim();
  }

  const rawUrl = source.FAST2SMS_API_URL || source.fast2sms_api;
  if (typeof rawUrl !== 'string' || rawUrl.trim() === '') {
    return;
  }

  let url;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error(
      `Invalid environment configuration: FAST2SMS_API_URL must be ${FAST2SMS_OTP_URL}`,
    );
  }

  const embeddedKey = url.searchParams.get('authorization');
  if (!source.FAST2SMS_API_KEY && embeddedKey) {
    source.FAST2SMS_API_KEY = embeddedKey.trim();
  }

  if (
    url.protocol !== 'https:' ||
    url.hostname !== 'www.fast2sms.com' ||
    url.pathname !== '/dev/bulkV2'
  ) {
    throw new Error(
      `Invalid environment configuration: FAST2SMS_API_URL must be ${FAST2SMS_OTP_URL}`,
    );
  }

  url.search = '';
  url.hash = '';
  source.FAST2SMS_API_URL = url.toString();
}

function parseRedisUrl(value) {
  if (!value) {
    return undefined;
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(
      'Invalid environment configuration: REDIS_URL must be a redis:// or rediss:// URL',
    );
  }

  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new Error(
      'Invalid environment configuration: REDIS_URL must be a redis:// or rediss:// URL',
    );
  }

  return value;
}

function formatIssues(error) {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');
}

export function loadEnv({ env, skipDotenv = false, dotenvPath } = {}) {
  if (!skipDotenv) {
    dotenv.config({ path: dotenvPath });
  }

  const source = applyTestDefaults({ ...(env ?? process.env) });
  normalizeFast2SmsEnv(source);
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${formatIssues(parsed.error)}`);
  }

  if (parsed.data.NODE_ENV === 'production' && parsed.data.PORT === 0) {
    throw new Error(
      'Invalid environment configuration: PORT must be between 1 and 65535 in production',
    );
  }

  const databaseName = extractDatabaseName(parsed.data.MONGODB_URI);
  if (parsed.data.NODE_ENV !== 'test' && databaseName !== parsed.data.DB_NAME) {
    throw new Error(
      `Invalid environment configuration: MONGODB_URI must use database name ${parsed.data.DB_NAME}`,
    );
  }

  const corsOrigins = parseCorsOrigins(parsed.data.CORS_ORIGINS);
  const otpDelivery =
    parsed.data.OTP_DELIVERY ?? (parsed.data.NODE_ENV === 'development' ? 'file' : 'disabled');
  if (otpDelivery === 'file' && parsed.data.NODE_ENV !== 'development') {
    throw new Error(
      'Invalid environment configuration: OTP_DELIVERY=file is only allowed when NODE_ENV=development',
    );
  }
  if (otpDelivery === 'sms' && !parsed.data.FAST2SMS_API_KEY) {
    throw new Error(
      'Invalid environment configuration: FAST2SMS_API_KEY is required when OTP_DELIVERY=sms',
    );
  }
  if (otpDelivery === 'sms' && !parsed.data.FAST2SMS_API_URL) {
    throw new Error(
      `Invalid environment configuration: FAST2SMS_API_URL is required when OTP_DELIVERY=sms`,
    );
  }

  const redisUrl = parseRedisUrl(parsed.data.REDIS_URL);
  if (parsed.data.NODE_ENV !== 'test' && !redisUrl) {
    throw new Error('Invalid environment configuration: REDIS_URL is required');
  }

  return Object.freeze({
    nodeEnv: parsed.data.NODE_ENV,
    port: parsed.data.PORT,
    mongodbUri: parsed.data.MONGODB_URI,
    corsOrigins: Object.freeze(corsOrigins),
    logLevel: parsed.data.LOG_LEVEL,
    requestBodyLimit: parsed.data.REQUEST_BODY_LIMIT,
    shutdownTimeoutMs: parsed.data.SHUTDOWN_TIMEOUT_MS,
    dbName: parsed.data.DB_NAME,
    apiPrefix: API_PREFIX,
    jwtAccessSecret: parsed.data.JWT_ACCESS_SECRET,
    jwtRefreshSecret: parsed.data.JWT_REFRESH_SECRET,
    jwtAccessTtl: parsed.data.JWT_ACCESS_TTL,
    jwtRefreshTtlDays: parsed.data.JWT_REFRESH_TTL_DAYS,
    otpPepper: parsed.data.OTP_PEPPER,
    otpTtlSeconds: parsed.data.OTP_TTL_SECONDS,
    otpLength: parsed.data.OTP_LENGTH,
    otpMaxAttempts: parsed.data.OTP_MAX_ATTEMPTS,
    otpResendCooldownSeconds: parsed.data.OTP_RESEND_COOLDOWN_SECONDS,
    otpDelivery,
    fast2smsApiKey: otpDelivery === 'sms' ? parsed.data.FAST2SMS_API_KEY : undefined,
    fast2smsApiUrl: otpDelivery === 'sms' ? parsed.data.FAST2SMS_API_URL : undefined,
    redisUrl,
    otpOutboxPath: '.otp-outbox/codes.jsonl',
    bcryptRounds: parsed.data.BCRYPT_ROUNDS,
    otpPhoneLimit: parsed.data.OTP_PHONE_LIMIT,
    otpIpLimit: parsed.data.OTP_IP_LIMIT,
    otpLimitWindowSeconds: parsed.data.OTP_LIMIT_WINDOW_SECONDS,
    requestCreateLimit: parsed.data.REQUEST_CREATE_LIMIT,
    requestCreateWindowSeconds: parsed.data.REQUEST_CREATE_WINDOW_SECONDS,
    defaultSearchRadiusMeters: parsed.data.DEFAULT_SEARCH_RADIUS_METERS,
    maxSearchRadiusMeters: parsed.data.MAX_SEARCH_RADIUS_METERS,
    isProduction: parsed.data.NODE_ENV === 'production',
    isTest: parsed.data.NODE_ENV === 'test',
    isDevelopment: parsed.data.NODE_ENV === 'development',
  });
}
