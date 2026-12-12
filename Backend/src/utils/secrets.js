import { createHash, randomBytes, randomInt } from 'node:crypto';

export function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

export function randomToken() {
  return randomBytes(32).toString('base64url');
}

export function randomOtp(length) {
  return randomInt(0, 10 ** length)
    .toString()
    .padStart(length, '0');
}
