# HemoGrid backend

Emergency Resource Locator API. Part 1 REST modules are implemented. Real-time delivery, Redis, and AWS are not. OTP SMS uses Fast2SMS when `OTP_DELIVERY=sms`.

## Requirements

- Node.js 22 or newer. The plan names Node.js 22 LTS. This repository allows `>=22`.
- A MongoDB database named `Hemo_Grid` when `NODE_ENV` is `development` or `production`.

## Setup

```bash
cd Backend
npm install
cp .env.example .env
```

Set `MONGODB_URI`, `REDIS_URL`, `CORS_ORIGINS`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `OTP_PEPPER` in `.env`. Do not commit `.env`. Redis is required when `NODE_ENV` is `development` or `production`.

Socket.io is attached to the HTTP server. Clients send the access token in `auth.token`. The server joins `user:{userId}` after authentication. Clients may join `request:{id}` or `provider:{id}` only through `room:join`, and only when that user is allowed to see the record. Request events omit address, description, and requester id. MongoDB remains the source of truth for requests and inventory. Redis holds rate-limit counters, the Socket.io adapter, and cache copies that are removed with an explicit invalidate.

`OTP_DELIVERY=sms` sends the code with `GET https://www.fast2sms.com/dev/bulkV2` using `route=otp`, `variables_values` for the code, and `numbers` as a 10-digit Indian mobile. The phone stored by the API must be `+91` followed by those 10 digits. The API never returns the code. With `OTP_DELIVERY=file` and `NODE_ENV=development`, codes are appended to `.otp-outbox/codes.jsonl` instead. Set `OTP_DELIVERY=disabled` to reject OTP requests with HTTP 503.

```bash
npm start
```

`npm run dev` restarts the process when source files change.

## Foundation endpoints

| Method | Path                        | Purpose              |
| ------ | --------------------------- | -------------------- |
| GET    | `/api/v1/health`            | Process is running   |
| GET    | `/api/v1/ready`             | MongoDB is connected |
| GET    | `/api/v1/docs`              | Swagger UI           |
| GET    | `/api/v1/docs/openapi.json` | OpenAPI document     |

## Tests

```bash
npm test
```

Tests use `mongodb-memory-server`. They do not read `.env` and they do not call a hosted database.

## Part 1 API groups

Authenticated routes use `Authorization: Bearer <accessToken>`.

- `/api/v1/auth` — OTP request, verify, refresh, logout
- `/api/v1/users` — profile, contact, location, privacy, sessions
- `/api/v1/donors` — donor profile and eligibility
- `/api/v1/providers` — provider profile and blood, oxygen, and ICU inventory
- `/api/v1/emergency-requests` — requests, matches, provider and donor responses
- `/api/v1/admin` — verification, suspension, moderation, audit log

Phone numbers use E.164, for example `+14155550123`. Blood matching uses the same blood group only. Clinical compatibility and medical eligibility rules are not configured, so a verified donor is not treated as medically eligible and a donor response does not change request fulfillment.

Verification documents store metadata only. File bytes and S3 are not implemented.

## Not implemented

SMS and other live OTP delivery, Redis, Socket.io, AWS, background jobs, analytics, and deployment packaging. Those belong to Part 2 or to a later OTP delivery task.
