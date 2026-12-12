import pino from 'pino';

const REDACTED = '[REDACTED]';

export function createLogger(config, destination) {
  const options = {
    level: config.logLevel ?? 'info',
    base: { service: 'hemogrid-backend' },
    redact: {
      paths: [
        'req.headers.authorization',
        'fast2smsApiKey',
        '*.fast2smsApiKey',
        '*.authorization',
        'req.headers.cookie',
        'password',
        'otp',
        'token',
        'refreshToken',
        'accessToken',
        'mongodbUri',
        'redisUrl',
        '*.redisUrl',
        'uri',
        '*.password',
        '*.otp',
        '*.token',
        '*.refreshToken',
        '*.accessToken',
      ],
      censor: REDACTED,
    },
  };

  if (destination) {
    return pino(options, destination);
  }

  return pino(options);
}
