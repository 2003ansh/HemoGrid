# Emergency Resource Locator – Backend Development Plan

## 1. Project Overview

Build a scalable, secure and modular backend for an Emergency Resource Locator platform.

The platform helps people find and coordinate emergency resources across three categories:

1. Blood donation
2. Oxygen availability
3. ICU bed availability

The system connects requesters with verified individual donors, hospitals, blood banks and oxygen suppliers.

### Primary Objectives

- Find nearby verified emergency resource providers using geospatial queries.
- Allow users to create and manage emergency requests.
- Match available resources against active requests.
- Provide real-time request status updates.
- Notify eligible providers about nearby emergencies.
- Provide administrative verification and moderation.
- Maintain resource availability and allocation accuracy.
- Support future horizontal scaling and AWS deployment.



## 2. Technology Stack


| Component               | Technology                                    |
| ----------------------- | --------------------------------------------- |
| Runtime                 | Node.js                                       |
| Language                | JavaScript (ES Modules)                       |
| Backend Framework       | Express.js                                    |
| Database                | MongoDB                                       |
| ODM                     | Mongoose                                      |
| Validation              | Zod                                           |
| Authentication          | JWT                                           |
| Password/secret hashing | bcryptjs                                      |
| Real-time communication | Socket.io                                     |
| Distributed cache       | Redis                                         |
| Redis client            | ioredis                                       |
| Logging                 | Pino + pino-http                              |
| Security                | Helmet                                        |
| Rate limiting           | express-rate-limit                            |
| API documentation       | Swagger / OpenAPI                             |
| Testing                 | Jest + Supertest                              |
| Code formatting         | Prettier                                      |
| Linting                 | ESLint                                        |
| Containerization        | Docker + Docker Compose                       |
| Cloud notifications     | AWS SNS                                       |
| Background processing   | BullMQ                                        |
| Maps/geospatial         | MongoDB 2dsphere                              |
| Email                   | Nodemailer (where email delivery is required) |
| Mongodb url             |                                              |


Use stable, mutually compatible package versions. Pin versions in package.json and commit package-lock.json.

---

Db name - Hemo_Grid

# PART 1 – Core Backend & Business Logic



## 3. Scope

Part 1 focuses on building the complete REST API, authentication, database architecture and emergency resource management.

By the end of this part, the application should support the complete core workflow without depending on real-time notifications or AWS integrations.

### Module 1: Project Foundation

Implement:

- Express server initialization.
- MongoDB connection.
- Environment configuration.
- Centralized error handling.
- Standard API response utility.
- Request validation middleware.
- Request logging.
- CORS configuration.
- Helmet security headers.
- API versioning.
- Health and readiness endpoints.
- Graceful shutdown.

Architecture:

Controller → Service → Model

Controllers must not contain business logic or direct database queries.

### Module 2: Authentication & Authorization

Implement OTP-based authentication.

Features:

- User registration using mobile number.
- OTP generation and verification.
- OTP expiration.
- Maximum OTP verification attempts.
- OTP resend cooldown.
- Per-phone and per-IP rate limiting.
- JWT access tokens.
- Refresh-token rotation.
- Refresh-token revocation.
- Logout.
- Session management.
- Role-based access control.

User roles:

- USER
- DONOR
- PROVIDER
- ADMIN
- SUPER_ADMIN

Security guidelines:

- Never store OTPs in plaintext.
- Store OTP hashes and expiry timestamps.
- Never expose OTPs in API responses or logs.
- Use cryptographically secure random OTP generation.
- Hash refresh tokens before storing them.
- Validate token expiry and revocation.
- Implement authorization at route and service levels where necessary.
- Do not trust roles supplied by frontend requests.



### Module 3: User Management

Implement:

- Get current user profile.
- Update user profile.
- Update contact details.
- Update user location.
- View account status.
- Deactivate account.
- Manage privacy preferences.
- View active sessions.

Use MongoDB GeoJSON Point for user locations.

Create 2dsphere indexes for geospatial operations.

Coordinates must always use:

[longitude, latitude]

### Module 4: Donor Management

Donors are individual users who can voluntarily register for blood donation.

Features:

- Donor registration.
- Blood group management.
- Donor availability management.
- Last donation date.
- Donor verification.
- Verification document submission.
- Admin approval/rejection.
- Donor location management.
- Donor profile management.

Donor verification statuses:

- PENDING
- VERIFIED
- REJECTED
- SUSPENDED

Important:

A verified donor is not automatically medically eligible for every request. Implement a separate eligibility validation layer based on approved medical guidance.

### Module 5: Resource Provider Management

Support institutional and commercial resource providers.

Provider categories:

- HOSPITAL
- BLOOD_BANK
- OXYGEN_SUPPLIER

Resource categories:

- BLOOD
- OXYGEN
- ICU

Features:

- Provider registration.
- Provider profile.
- Resource category registration.
- Location management.
- Availability updates.
- Available quantity management.
- Verification documents.
- Admin approval/rejection.
- Provider suspension.
- Resource inventory management.

Use separate resource-specific validation rules.

Examples:

Blood:

- Blood group
- Available units
- Storage/expiry information where applicable

Oxygen:

- Supply type
- Cylinder or other approved unit
- Available quantity
- Capacity and relevant specifications

ICU:

- Available beds
- Hospital details
- Relevant facility capabilities

Do not use one generic quantity field without preserving resource-specific semantics.

### Module 6: Emergency Request Management

Allow authenticated users to create emergency requests.

Request categories:

- BLOOD
- OXYGEN
- ICU

Request fields should include:

- Requester
- Resource type
- Required quantity
- Quantity unit
- Blood group when applicable
- Urgency
- Required-by date/time
- Request location
- Address
- Description
- Status
- Expiration timestamp

Request statuses:

- PENDING
- MATCHING
- PARTIALLY_FULFILLED
- FULFILLED
- CANCELLED
- EXPIRED

Features:

- Create request.
- Get request details.
- List user requests.
- Update permitted request fields.
- Cancel request.
- Track request status.
- View matching providers.
- View fulfillment progress.
- Admin moderation.

Implement strict status transition validation.

Do not allow arbitrary status updates from the frontend.

### Module 7: Geospatial Matching Engine

This is one of the most important modules.

Use MongoDB 2dsphere indexes and geospatial aggregation/query operators.

Features:

- Find providers within a configurable radius.
- Find verified donors nearby.
- Find available hospitals.
- Find available oxygen suppliers.
- Filter by resource type.
- Filter by blood group.
- Filter by availability.
- Rank matches by distance.
- Support configurable search radius.
- Exclude suspended or unverified providers.

Matching process:

1. Validate emergency request.
2. Identify the required resource category.
3. Identify eligible providers.
4. Apply resource-specific compatibility rules.
5. Apply verification and availability filters.
6. Calculate geographic distance.
7. Rank results.
8. Return matching providers.

Never implement clinical compatibility assumptions as hardcoded informal rules. Blood compatibility and donor eligibility must follow clinically approved guidance.

Do not expose exact donor coordinates or private contact information to unauthorized users.

### Module 8: Resource Allocation

Implement the initial resource allocation engine.

Features:

- Provider response to emergency requests.
- Accept or decline requests.
- Reserve available inventory.
- Track allocated quantities.
- Track remaining quantities.
- Prevent duplicate allocations.
- Prevent over-allocation.
- Release expired or cancelled reservations.
- Update request fulfillment status.

Use MongoDB transactions where multiple documents must be updated atomically.

Use conditional updates and database-level constraints to prevent race conditions.

Never rely exclusively on frontend validation for inventory management.

### Module 9: Admin Management

Implement administrative APIs for:

- User management.
- Donor verification.
- Provider verification.
- Verification rejection.
- Provider suspension.
- Emergency request moderation.
- Resource monitoring.
- Account management.
- Audit log access.

Every sensitive administrative operation must be recorded in an audit log.

Record:

- Admin ID
- Action
- Target entity
- Timestamp
- Previous state where appropriate
- Updated state
- Reason



### Module 10: API Documentation

Use Swagger / OpenAPI.

Every API should document:

- Endpoint
- HTTP method
- Authentication requirements
- Required role
- Request parameters
- Request body
- Response structure
- Validation errors
- Authorization errors
- Possible failure scenarios

Documentation must be useful for frontend developers, QA engineers and future backend developers.

### Part 1 Deliverables

At the end of Part 1:

- Complete REST API backend.
- Authentication and authorization.
- User and donor management.
- Resource provider management.
- Emergency request management.
- Geospatial matching.
- Resource allocation.
- Admin APIs.
- MongoDB indexes and schemas.
- Swagger documentation.
- Unit and integration tests.
- Postman collection.
- Environment configuration documentation.

---



# PART 2 – Real-time Infrastructure & Production Integrations



## 4. Scope

Part 2 builds on the completed APIs from Part 1.

It introduces real-time communication, distributed infrastructure, notifications, analytics and production deployment.

### Module 11: Socket.io Integration

Implement authenticated WebSocket connections.

Features:

- JWT-based socket authentication.
- User-specific rooms.
- Request-specific rooms.
- Provider-specific rooms.
- Join and leave room management.
- Connection lifecycle management.
- Reconnection handling.
- Event authorization.

Socket events:

REQUEST:

- request:created
- request:updated
- request:matched
- request:fulfilled
- request:cancelled

DONOR:

- donor:availability_updated
- donor:response
- donor:verification_updated

PROVIDER:

- provider:availability_updated
- provider:response
- provider:resource_updated

NOTIFICATION:

- notification:new
- notification:read

Validate every socket event.

Never trust a room ID supplied by a client without verifying authorization.

### Module 12: Redis Integration

Use Redis for distributed coordination.

Features:

- Socket.io Redis adapter.
- Distributed rate limiting.
- Caching frequently accessed data.
- Temporary OTP storage if adopted instead of MongoDB.
- Session-related coordination.
- Background job coordination.

Define cache invalidation rules.

Never treat Redis as the authoritative source of emergency request or resource inventory data.

### Module 13: Notification System

Build a centralized notification service.

Notification channels:

- In-app notifications.
- SMS notifications.
- Push notifications.
- Email notifications where appropriate.

Use AWS SNS for SMS delivery and AWS Lambda for notification fan-out where appropriate.

Features:

- Nearby donor notification.
- Nearby provider notification.
- New emergency request alert.
- Request acceptance notification.
- Request status update.
- Request fulfillment notification.
- Provider verification notification.

Requirements:

- Notification preferences.
- Retry handling.
- Delivery status tracking.
- Duplicate notification prevention.
- Notification audit history.
- Rate limiting.
- Notification templates.

Notifications must never expose unnecessary patient information.

### Module 14: Background Jobs

Use BullMQ with Redis.

Background jobs:

- Expired request processing.
- Reservation expiration.
- Notification fan-out.
- Retry failed notifications.
- Resource availability reminders.
- Periodic data cleanup.
- Analytics aggregation.

Use retry policies, exponential backoff and dead-letter handling.

Jobs must be idempotent.

### Module 15: Analytics & Heatmap APIs

Implement administrative analytics.

Metrics:

- Total emergency requests.
- Active requests.
- Fulfilled requests.
- Pending requests.
- Resource availability.
- Blood group demand.
- Resource demand by location.
- Provider distribution.
- Average response time.
- Request fulfillment time.
- Supply versus demand.

Use MongoDB geospatial aggregation and suitable aggregation pipelines.

Heatmap APIs should return aggregated geographic data.

Do not expose identifiable patient or donor information through analytics.

### Module 16: AWS Integration

Prepare integrations for:

- AWS SNS – SMS notifications.
- AWS Lambda – Notification processing.
- AWS S3 – Verification documents.
- AWS CloudWatch – Logs and monitoring.
- AWS IAM – Least-privilege service permissions.

Use AWS SDK for JavaScript v3.

Never hardcode AWS credentials.

Use environment variables locally and IAM roles in deployed environments.

### Module 17: Security Hardening

Implement:

- Secure HTTP headers.
- Request rate limiting.
- OTP abuse protection.
- Input validation.
- NoSQL injection protection.
- Secure JWT handling.
- Refresh-token rotation.
- Access control.
- Sensitive data masking.
- Audit logging.
- File upload validation.
- CORS restrictions.
- Request size limits.
- Security event logging.

Implement privacy-by-design principles.

### Module 18: Testing & Performance

Implement:

- Unit testing.
- Integration testing.
- Authentication testing.
- Authorization testing.
- Geospatial query testing.
- Concurrent allocation testing.
- Socket event testing.
- Notification testing.
- API load testing.

Test scenarios:

1. Multiple users create emergency requests simultaneously.
2. Multiple providers accept the same request.
3. Resource inventory reaches zero.
4. Provider availability changes while matching is running.
5. Request expires during an allocation attempt.
6. Unauthorized users attempt to access private requests.
7. Socket reconnects after network interruption.
8. Notification delivery fails and must retry.



### Module 19: Deployment & Monitoring

Prepare:

- Dockerized backend.
- Production environment configuration.
- MongoDB deployment configuration.
- Redis deployment configuration.
- Reverse proxy configuration.
- Health checks.
- Readiness checks.
- Structured logging.
- Error monitoring.
- Performance monitoring.
- Deployment documentation.



### Part 2 Deliverables

- Socket.io real-time infrastructure.
- Redis integration.
- Notification service.
- AWS integrations.
- Background workers.
- Analytics and heatmap APIs.
- Security hardening.
- Performance tests.
- Docker production setup.
- Deployment documentation.

---



# 5. Package Installation Plan



## Core dependencies

npm install express mongoose dotenv cors helmet zod

## Authentication

npm install jsonwebtoken bcryptjs

## OTP and security utilities

npm install express-rate-limit rate-limiter-flexible

## Logging

npm install pino pino-http

## Real-time communication

npm install socket.io @socket.io/redis-adapter

## Redis and background processing

npm install ioredis bullmq

## AWS

npm install @aws-sdk/client-sns @aws-sdk/client-s3

## File uploads

npm install multer

## API documentation

npm install swagger-ui-express swagger-jsdoc

## Email

npm install nodemailer

## Testing

npm install -D jest supertest mongodb-memory-server

## Code quality

npm install -D eslint prettier

Configure Jest for ES Modules or use a compatible test runner configuration.

Additional packages should only be introduced when there is a clear requirement. Avoid redundant dependencies.

---



# 6. Mandatory Development Guidelines

Cursor must follow these guidelines throughout development.

## Architecture

1. Follow Controller → Service → Model architecture.
2. Keep controllers thin.
3. Put all business logic inside service classes or service modules.
4. Keep database operations inside the appropriate service/repository layer.
5. Separate authentication, authorization and validation.
6. Use reusable utilities and middleware.
7. Avoid large monolithic files.
8. Avoid circular dependencies.
9. Use dependency injection where it improves testability.



## JavaScript

1. Use ES Modules.
2. Use async/await.
3. Prefer const over let.
4. Never use var.
5. Use descriptive variable and function names.
6. Avoid unnecessary nested conditionals.
7. Handle rejected promises.
8. Avoid unnecessary abstractions.
9. Do not use TypeScript.



## Database

1. Use Mongoose schemas.
2. Define indexes deliberately.
3. Use GeoJSON for location fields.
4. Use 2dsphere indexes for geographic queries.
5. Validate data at schema and API levels.
6. Avoid unnecessary database queries.
7. Use transactions for critical multi-document operations.
8. Prevent duplicate records.
9. Never expose internal MongoDB errors directly.
10. Maintain audit history for sensitive operations.



## API Design

1. Use REST conventions.
2. Prefix all APIs with `/api/v1`.
3. Use correct HTTP status codes.
4. Return a consistent JSON structure.
5. Validate every request.
6. Implement pagination for list APIs.
7. Support filtering and sorting where appropriate.
8. Never trust client-provided user IDs or roles.
9. Implement proper authorization.
10. Document all endpoints.



## Error Handling

Use centralized error handling.

Standard success response:

{
"success": true,
"message": "Request completed successfully",
"data": {}
}

Standard error response:

{
"success": false,
"message": "Validation failed",
"errors": []
}

Do not expose stack traces, database credentials or sensitive internal information in production.

## Security

1. Never commit secrets.
2. Never log OTPs or tokens.
3. Hash sensitive authentication data.
4. Validate access permissions on every protected resource.
5. Prevent IDOR vulnerabilities.
6. Apply rate limits to authentication and emergency request creation.
7. Sanitize and validate inputs.
8. Protect private donor and patient information.
9. Maintain administrative audit logs.
10. Apply least-privilege principles.



## Testing

1. Every service should have relevant unit tests.
2. Every API module should have integration tests.
3. Test authorization and validation failures.
4. Test duplicate requests and concurrent allocations.
5. Test edge cases.
6. Do not consider a module complete until its tests pass.

---



# 7. Recommended Backend Folder Structure

backend/
├── src/
│ ├── config/
│ │ ├── database.js
│ │ ├── redis.js
│ │ ├── env.js
│ │ ├── logger.js
│ │ └── aws.js
│ │
│ ├── modules/
│ │ ├── auth/
│ │ ├── users/
│ │ ├── donors/
│ │ ├── providers/
│ │ ├── resources/
│ │ ├── emergency-requests/
│ │ ├── matching/
│ │ ├── allocations/
│ │ ├── notifications/
│ │ ├── admin/
│ │ └── analytics/
│ │
│ ├── middleware/
│ ├── sockets/
│ ├── workers/
│ ├── jobs/
│ ├── integrations/
│ │ ├── aws/
│ │ └── sms/
│ │
│ ├── utils/
│ ├── validators/
│ ├── docs/
│ ├── app.js
│ └── server.js
│
├── tests/
│ ├── unit/
│ ├── integration/
│ └── fixtures/
│
├── scripts/
├── docker/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── package.json
└── README.md

Each module should contain its own:

- model
- controller
- service
- routes
- validator
- tests (where appropriate)

---



# 8. Cursor Implementation Instructions

Follow this workflow strictly.

### Step 1 – Analyze and Plan

- Inspect the current repository.
- Review existing files before creating anything.
- Identify missing dependencies and configurations.
- Create a complete implementation checklist.
- Identify dependencies between modules.
- Do not overwrite existing working code without justification.



### Step 2 – Implement Part 1

Implement modules in dependency order.

After each module:

- Explain what was implemented.
- List created and modified files.
- Explain API endpoints.
- Run relevant tests.
- Fix errors before moving forward.
- Update Swagger documentation.
- Update the implementation checklist.



### Step 3 – Part 1 Completion Review

Before starting Part 2:

- Verify all APIs.
- Verify database indexes.
- Run the complete test suite.
- Review security and authorization.
- Check API documentation.
- Generate a Postman collection.
- Document outstanding issues.

Do not begin Part 2 if critical Part 1 functionality is incomplete.

### Step 4 – Implement Part 2

Implement Socket.io, Redis, notifications, AWS integrations, background jobs and analytics.

Follow the same module-by-module implementation and testing process.

### Step 5 – Final Review

Produce:

1. Complete backend source code.
2. README with installation instructions.
3. `.env.example`.
4. Swagger documentation.
5. Postman collection.
6. Database schema documentation.
7. API reference.
8. Architecture documentation.
9. Deployment instructions.
10. Testing report.

---



# 9. Important Rules for Cursor

- Do not generate the entire backend in one response.
- Do not skip modules.
- Do not create placeholder functions and mark them complete.
- Do not use mock data in production business logic.
- Do not implement fake SMS delivery.
- Do not hardcode business rules.
- Do not put business logic in routes or controllers.
- Do not introduce unnecessary dependencies.
- Do not use an in-memory array as a substitute for MongoDB.
- Do not skip error handling.
- Do not skip tests.
- Do not start frontend development.
- Maintain a `BACKEND_IMPLEMENTATION_PLAN.md` file and update it as development progresses.
- Maintain an `API_CHANGELOG.md` whenever an API contract changes.
- Ask for clarification when an important business rule is undefined instead of silently inventing it.
- Treat medical eligibility, resource compatibility and emergency prioritization as rules requiring approved domain guidance.



## Definition of Done

A module is complete only when:

- Its database schema is implemented.
- Its validation is implemented.
- Its service logic is implemented.
- Its controllers and routes are implemented.
- Authentication and authorization are applied.
- Swagger documentation is updated.
- Relevant tests pass.
- Error scenarios are handled.
- The implementation checklist is updated.

**Final objective:** Deliver a modular, secure and scalable Emergency Resource Locator backend that can support real-world emergency resource discovery and coordination, with a clear separation between core business logic and distributed real-time infrastructure.