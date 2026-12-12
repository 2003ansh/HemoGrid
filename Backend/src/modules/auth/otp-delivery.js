import { appendFile, mkdir } from 'node:fs/promises';
import { URL } from 'node:url';
import path from 'node:path';
import { ApiError } from '../../utils/ApiError.js';

export function toFast2SmsNumber(phone) {
  const match = /^\+91([6-9]\d{9})$/.exec(phone);
  if (!match) {
    throw new ApiError(400, 'SMS delivery supports Indian mobile numbers in +91 format');
  }
  return match[1];
}

export function buildFast2SmsOtpUrl({ apiUrl, apiKey, otp, numbers }) {
  const url = new URL(apiUrl);
  url.search = '';
  url.searchParams.set('authorization', apiKey);
  url.searchParams.set('route', 'otp');
  url.searchParams.set('variables_values', otp);
  url.searchParams.set('numbers', numbers);
  return url;
}

export function createOtpDelivery(config, { fetchImpl = globalThis.fetch } = {}) {
  if (config.otpDelivery === 'file') {
    if (config.nodeEnv !== 'development') {
      throw new Error('File OTP delivery is only allowed in development');
    }

    return {
      mode: 'file',
      async send({ phone, purpose, otp }) {
        const filePath = path.resolve(config.otpOutboxPath);
        await mkdir(path.dirname(filePath), { recursive: true });
        const line = `${JSON.stringify({ at: new Date().toISOString(), phone, purpose, otp })}\n`;
        await appendFile(filePath, line, { mode: 0o600 });
      },
    };
  }

  if (config.otpDelivery === 'sms') {
    return {
      mode: 'sms',
      async send({ phone, otp }) {
        const numbers = toFast2SmsNumber(phone);
        const url = buildFast2SmsOtpUrl({
          apiUrl: config.fast2smsApiUrl,
          apiKey: config.fast2smsApiKey,
          otp,
          numbers,
        });

        let response;
        try {
          response = await fetchImpl(url, {
            method: 'GET',
            headers: { Authorization: config.fast2smsApiKey },
            signal: globalThis.AbortSignal.timeout(10000),
          });
        } catch {
          throw new ApiError(502, 'OTP delivery failed');
        }

        const payload = await response.json().catch(() => null);

        if (!response.ok || payload?.return !== true) {
          throw new ApiError(502, 'OTP delivery failed');
        }
      },
    };
  }

  return {
    mode: 'disabled',
    async send() {
      throw new ApiError(503, 'OTP delivery is not configured');
    },
  };
}
