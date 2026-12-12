# Emergency Resource Locator — Frontend Implementation Plan

## 1. Project Objective

Build a responsive, production-ready frontend for the Emergency Resource Locator platform.

The platform helps people discover and request emergency resources, including:

- Blood
- Oxygen
- ICU beds

It connects people requesting emergency resources with verified donors, hospitals, blood banks, and oxygen suppliers.

The frontend must integrate with the existing backend. The backend is the source of truth for business logic, authentication, resource availability, matching, allocations, and request statuses.

**Important:** Do not recreate backend functionality in the frontend or assume API contracts. Inspect the existing backend API documentation, routes, controllers, validation schemas, and Socket.IO implementation before developing integrations.

---



## 2. Technology Stack

Use the following stack unless the existing repository already establishes a compatible standard.


| Area                    | Technology                     |
| ----------------------- | ------------------------------ |
| Framework               | React                          |
| Language                | JavaScript (ES Modules)        |
| Build tool              | Vite                           |
| Routing                 | React Router                   |
| Styling                 | Tailwind CSS                   |
| API integration         | Axios                          |
| Server state            | TanStack Query                 |
| Local state             | Zustand                        |
| Forms                   | React Hook Form                |
| Validation              | Zod                            |
| Maps                    | Leaflet / React Leaflet        |
| Real-time communication | Socket.IO Client               |
| Notifications           | React Hot Toast or Sonner      |
| Icons                   | Lucide React                   |
| Charts                  | Recharts                       |
| Testing                 | Vitest + React Testing Library |
| Code quality            | ESLint + Prettier              |


Avoid unnecessary dependencies. Reuse existing packages if the repository already has them.

---



## Backend server and API endpoints

The running backend is the contract. Do not invent paths.

### Server URL

| Use | URL |
| --- | --- |
| HTTP server | `http://localhost:3000` |
| REST base | `http://localhost:3000/api/v1` |
| Swagger UI | `http://localhost:3000/api/v1/docs` |
| OpenAPI JSON | `http://localhost:3000/api/v1/docs/openapi.json` |
| Socket.IO | `http://localhost:3000` (same origin as the HTTP server) |

Local frontend origin expected by backend CORS: `http://localhost:5173`.

Frontend environment:

```text
VITE_API_BASE_URL=http://localhost:3000/api/v1
VITE_SOCKET_URL=http://localhost:3000
```

Authenticated REST calls send `Authorization: Bearer <accessToken>`. Socket.IO sends the same access token in `auth.token`. After connect, the server joins `user:{userId}`. Clients join `request:{id}` or `provider:{id}` only with `room:join`.

### Public

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/health` | Process is running |
| GET | `/api/v1/ready` | MongoDB and Redis are connected |
| GET | `/api/v1/docs` | Swagger UI |
| GET | `/api/v1/docs/openapi.json` | OpenAPI document |

### Auth — `/api/v1/auth`

| Method | Path | Auth |
| --- | --- | --- |
| POST | `/api/v1/auth/otp/request` | Public |
| POST | `/api/v1/auth/otp/verify` | Public |
| POST | `/api/v1/auth/refresh` | Public (refresh token in body) |
| POST | `/api/v1/auth/logout` | Bearer |
| DELETE | `/api/v1/auth/sessions/:sessionId` | Bearer |

### Users — `/api/v1/users`

All require Bearer.

| Method | Path |
| --- | --- |
| GET | `/api/v1/users/me` |
| GET | `/api/v1/users/me/status` |
| PATCH | `/api/v1/users/me` |
| POST | `/api/v1/users/me/contact/otp` |
| PATCH | `/api/v1/users/me/contact` |
| PATCH | `/api/v1/users/me/location` |
| PATCH | `/api/v1/users/me/privacy` |
| POST | `/api/v1/users/me/deactivate` |
| GET | `/api/v1/users/me/sessions` |
| DELETE | `/api/v1/users/me/sessions/:sessionId` |

### Donors — `/api/v1/donors`

All require Bearer.

| Method | Path |
| --- | --- |
| POST | `/api/v1/donors` |
| GET | `/api/v1/donors/me` |
| PATCH | `/api/v1/donors/me` |
| PATCH | `/api/v1/donors/me/availability` |
| POST | `/api/v1/donors/me/verification-documents` |
| GET | `/api/v1/donors/me/eligibility` |

### Providers — `/api/v1/providers`

All require Bearer.

| Method | Path |
| --- | --- |
| POST | `/api/v1/providers` |
| GET | `/api/v1/providers/me` |
| PATCH | `/api/v1/providers/me` |
| POST | `/api/v1/providers/me/verification-documents` |
| POST | `/api/v1/providers/me/resources/blood` |
| PATCH | `/api/v1/providers/me/resources/blood/:resourceId` |
| POST | `/api/v1/providers/me/resources/oxygen` |
| PATCH | `/api/v1/providers/me/resources/oxygen/:resourceId` |
| POST | `/api/v1/providers/me/resources/icu` |
| PATCH | `/api/v1/providers/me/resources/icu/:resourceId` |

### Emergency requests — `/api/v1/emergency-requests`

All require Bearer. There is no separate allocations router. Fulfillment and responses live on the request.

| Method | Path |
| --- | --- |
| POST | `/api/v1/emergency-requests` |
| GET | `/api/v1/emergency-requests` |
| GET | `/api/v1/emergency-requests/open` |
| GET | `/api/v1/emergency-requests/:requestId` |
| PATCH | `/api/v1/emergency-requests/:requestId` |
| POST | `/api/v1/emergency-requests/:requestId/cancel` |
| GET | `/api/v1/emergency-requests/:requestId/matches` |
| GET | `/api/v1/emergency-requests/:requestId/fulfillment` |
| POST | `/api/v1/emergency-requests/:requestId/responses` |
| POST | `/api/v1/emergency-requests/:requestId/donor-responses` |

### Admin — `/api/v1/admin`

All require Bearer and role `ADMIN` or `SUPER_ADMIN`.

| Method | Path |
| --- | --- |
| GET | `/api/v1/admin/users` |
| PATCH | `/api/v1/admin/users/:userId/role` |
| POST | `/api/v1/admin/users/:userId/deactivate` |
| POST | `/api/v1/admin/donors/:donorId/verification` |
| POST | `/api/v1/admin/providers/:providerId/verification` |
| POST | `/api/v1/admin/providers/:providerId/suspend` |
| POST | `/api/v1/admin/requests/:requestId/cancel` |
| GET | `/api/v1/admin/resources` |
| GET | `/api/v1/admin/audit-logs` |

### Socket.IO

Client → server:

- `room:join` with `{ room }` where `room` is `request:{id}` or `provider:{id}`
- `room:leave` with the same shape

Server → client (room-scoped; request payloads omit address, description, and requester id):

- `request:created`
- `request:updated`
- `request:matched`
- `request:fulfilled`
- `request:cancelled`
- `donor:availability_updated`
- `donor:verification_updated`
- `donor:response`
- `provider:availability_updated`
- `provider:resource_updated`
- `provider:response`

Request bodies, query params, and response envelopes are defined by the backend Zod schemas and `GET /api/v1/docs`. Use those, not guessed fields.

---



## 3. Development Strategy

Implement the frontend in two parts.

### PART 1 — Core Application and User Workflows

Build the primary application, including authentication, resource discovery, emergency requests, donor/provider workflows, and request tracking.

#### Module 1: Project Setup and Architecture

- Initialize the frontend project.
- Configure routing and application layouts.
- Configure environment variables.
- Set up Axios with a centralized API client.
- Configure global error handling.
- Configure TanStack Query.
- Create reusable UI components.
- Implement responsive layouts.
- Establish consistent typography, colors, spacing, and design tokens.

Suggested structure:

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── forms/
│   │   ├── layout/
│   │   ├── maps/
│   │   └── ui/
│   ├── pages/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── resources/
│   │   ├── requests/
│   │   ├── donors/
│   │   ├── providers/
│   │   └── admin/
│   ├── layouts/
│   ├── routes/
│   ├── services/
│   │   ├── api/
│   │   ├── auth/
│   │   └── socket/
│   ├── hooks/
│   ├── context/
│   ├── store/
│   ├── schemas/
│   ├── constants/
│   ├── utils/
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
├── .env.example
├── package.json
└── README.md
```

Keep modules independent and avoid putting API calls, business logic, and UI rendering into the same component.

#### Module 2: Authentication and User Management

Implement the authentication screens and flows supported by the backend.

Screens:

- Login
- Registration
- Profile
- Account settings
- Logout

Requirements:

- Support the backend's actual authentication mechanism.
- Implement access-token handling and refresh-token handling only if supported by the backend.
- Protect authenticated routes.
- Handle expired sessions.
- Support role-based navigation.
- Display validation errors returned by the backend.

Do not assume OTP delivery exists.

Development-only OTP values must never be exposed or presented as successfully delivered in production. If the backend does not provide a production authentication method for a workflow, clearly show that the workflow is unavailable rather than simulating successful authentication.

#### Module 3: User Dashboard

Create a dashboard for people looking for emergency resources.

Display:

- Active emergency requests.
- Request status.
- Nearby resource availability.
- Recent activity.
- Quick actions to create an emergency request.
- Location-based resource discovery.

Quick actions:

- Find Blood
- Find Oxygen
- Find ICU Bed
- Create Emergency Request

The dashboard must adapt to the authenticated user's role.

#### Module 4: Resource Discovery

Create a unified resource discovery experience.

Resource categories:

1. Blood
2. Oxygen
3. ICU Beds

Features:

- Search resources by location.
- Filter by resource category.
- Filter by availability.
- Filter by supported resource-specific attributes.
- Show nearby results.
- Display distance where supported by backend data.
- Display provider details.
- Display last availability update where available.
- Provide a map and list view.
- Provide a resource detail page or panel.

Blood-specific filters:

- Blood group.

Oxygen-specific filters:

- Only use filters supported by the backend resource model, such as oxygen type or available quantity.

ICU-specific filters:

- Only use supported attributes, such as bed category or availability.

Do not invent filters or resource attributes that do not exist in the backend.

Map requirements:

- Display resource locations using backend coordinates.
- Support user-location selection only after obtaining browser permission.
- Allow users to switch between map and list views.
- Handle missing or invalid coordinates gracefully.
- Never expose private user information through map markers.



#### Module 5: Emergency Request Management

Implement the complete emergency request workflow supported by the backend.

Screens/components:

- Create emergency request.
- Emergency request details.
- My requests.
- Request history.
- Request status tracking.

Request form should dynamically display fields based on resource type.

Common fields may include:

- Resource type.
- Required quantity.
- Quantity unit.
- Urgency.
- Required-by date/time.
- Location.
- Address.
- Additional description.

Blood requests may include a blood group field.

Requirements:

- Use backend validation rules.
- Display field-level validation errors.
- Prevent duplicate submissions.
- Show confirmation after successful creation.
- Display request status and available allocations.
- Allow cancellation or modification only when the backend permits it.



#### Module 6: Donor Workflow

Implement donor-facing functionality supported by the backend.

Screens:

- Donor profile.
- Donor registration or profile completion.
- Availability management.
- Donor request notifications or request list.
- Donor activity/history.

Display:

- Donor verification status.
- Registered blood group.
- Availability status.
- Location.
- Relevant request information.

Important business rule:

- Blood matching must use exact same blood group only.
- A verified donor must not be represented as medically eligible or medically cleared.
- The frontend must not implement clinical compatibility or donor eligibility calculations.
- Use wording such as "Blood group matches" or "Verification status: Verified".
- Never display "Medically eligible", "Compatible donor", or equivalent claims based only on verification or blood-group matching.



#### Module 7: Resource Provider Workflow

Implement provider-facing functionality for hospitals, blood banks, and oxygen suppliers.

Screens:

- Provider dashboard.
- Provider profile.
- Resource inventory.
- Availability management.
- Incoming requests.
- Allocation details.
- Availability history, if supported.

Requirements:

- Display resource inventory.
- Allow authorized providers to update availability.
- Support resource-specific quantity units.
- Display incoming requests and their statuses.
- Allow providers to respond to requests through supported backend operations.
- Prevent unauthorized inventory updates.
- Clearly distinguish available, reserved, allocated, and unavailable quantities where the backend exposes those states.

Do not calculate or invent allocation outcomes in the frontend.

#### Module 8: Core UI and UX

Build reusable components:

- Navbar and sidebar.
- Dashboard cards.
- Resource cards.
- Status badges.
- Search and filter controls.
- Data tables.
- Pagination.
- Forms and form fields.
- Confirmation dialogs.
- Loading skeletons.
- Empty states.
- Error states.
- Toast notifications.
- Map markers and map popups.

Design principles:

- Emergency-oriented, clean interface.
- Clear visual hierarchy.
- Easy-to-understand actions.
- Responsive desktop, tablet, and mobile layouts.
- Accessible form labels and keyboard navigation.
- Avoid excessive animations.
- Make urgent information easy to identify without overwhelming users.

**Part 1 deliverable:**

A working frontend with authentication, role-aware dashboards, resource discovery, emergency requests, donor workflows, and provider workflows integrated with the backend.

---



### PART 2 — Real-Time Features, Admin Dashboard, and Production Readiness



#### Module 9: Real-Time Request Tracking

Integrate Socket.IO if the backend exposes the corresponding events.

Features:

- Live emergency request status updates.
- Allocation updates.
- Provider response updates.
- Relevant donor notifications.
- Connection status indicator.
- Automatic reconnection.
- Duplicate event protection.
- Query invalidation or state synchronization after receiving events.

Before implementation:

- Inspect backend socket namespaces.
- Inspect authentication requirements.
- Inspect room-joining rules.
- Inspect event names and payload structures.
- Inspect connection lifecycle and authorization.

Do not invent socket events.

REST APIs should remain the source of truth. Socket events should update or invalidate frontend data, not independently determine business outcomes.

If Socket.IO is not available for a particular workflow, use the backend's supported REST functionality and do not simulate real-time updates.

#### Module 10: Notifications

Create an in-app notification experience.

Features:

- Notification list.
- Unread notification count.
- Read/unread status.
- Notification timestamps.
- Navigation to the relevant request or resource.
- Real-time notification updates where supported.

Only implement notification channels that are actually supported by the backend.

Do not claim that SMS, WhatsApp, email OTP, or any other OTP delivery has occurred.

#### Module 11: Admin Dashboard

Create a separate admin experience with role-based access.

Dashboard:

- Total users.
- Total donors.
- Total providers.
- Active emergency requests.
- Resource availability overview.
- Pending verification requests.
- Recent activity.

Admin modules:

**User Management**

- View users.
- Search and filter users.
- View user details.
- Activate/deactivate users where permitted.

**Donor Management**

- View donor profiles.
- Review donor verification status.
- Approve/reject verification where supported.
- View submitted verification metadata.

**Provider Management**

- View providers.
- Review provider verification status.
- Approve/reject providers where supported.
- View resource inventory.

**Emergency Request Management**

- View all requests.
- Filter by status, resource type, urgency, and location.
- View request details.
- Perform permitted administrative actions.

**Resource Management**

- View resources.
- Monitor availability.
- Identify outdated availability information.
- View resource/provider details.

**Audit and Activity**

- Display administrative actions if the backend exposes audit logs.
- Show actor, action, timestamp, and affected entity.

Never expose administrative actions to unauthorized roles.

#### Module 12: Analytics and Heatmaps

Integrate analytics endpoints if available.

Potential visualizations:

- Emergency requests by resource type.
- Requests by status.
- Resource availability by region.
- Demand versus supply.
- Request trends over time.
- Geographic demand heatmap.

Use Recharts for supported chart data.

Use Leaflet for geographic visualizations.

Important:

- Use backend-provided aggregated data.
- Do not derive medical conclusions.
- Do not expose personal donor or requester details in aggregated visualizations.
- Clearly indicate when analytics data is unavailable.



#### Module 13: Verification Metadata

Build screens to display verification metadata returned by the backend.

Potential fields:

- Document type.
- Reference identifier.
- Submission timestamp.
- Verification status.
- Reviewer information, if available.

Important exclusions:

- Do not implement document uploads.
- Do not implement file storage.
- Do not send binary or base64 document data.
- Do not integrate S3 or another file-storage provider for verification documents.
- Do not create fake upload controls or mock upload success messages.

The frontend may display metadata and verification status only.

#### Module 14: Production Readiness

Implement:

- Responsive UI testing.
- Route protection testing.
- Role-based access testing.
- API integration testing.
- Form validation testing.
- Error and loading-state testing.
- Socket reconnection testing where applicable.
- Accessibility checks.
- Performance optimization.
- Lazy-loaded routes.
- Pagination and query caching.
- Environment configuration.
- Production build verification.

Security requirements:

- Never hardcode secrets.
- Do not store sensitive credentials in localStorage unnecessarily.
- Follow the backend's token storage and refresh strategy.
- Do not trust frontend role checks as authorization.
- Enforce permissions through backend APIs.
- Avoid exposing private information in URLs or logs.
- Do not log authentication tokens or OTP values.

**Part 2 deliverable:**

A production-ready frontend with real-time tracking, the admin actions the API actually exposes, verification metadata, and integration testing. Do not add the items in section 4.E.

---



## Hospital beds and oxygen

ICU beds, general ward beds, and oxygen belong to a hospital. A patient does not raise those the way they raise a blood request.

- A hospital publishes one snapshot: ICU available and total, general ward available and total, oxygen cylinders, and oxygen liters. `PUT /api/v1/hospitals/me/availability`.
- Signed-in users see that snapshot at `GET /api/v1/hospitals/availability`.
- A user requests one hospital, one resource, and a quantity. The hospital must already have at least that quantity published.
- The hospital administration accepts or rejects the ticket. Accept reduces the published available count. Reject leaves the count unchanged.
- The requester can cancel a ticket only while it is pending.
- Blood requests stay on `/api/v1/emergency-requests`.

## 4. Mandatory Business Rules and Exclusions

These are deliberate project decisions and must not be implemented differently.

### A. OTP Delivery

- Build login and registration by calling `POST /api/v1/auth/otp/request` and `POST /api/v1/auth/otp/verify`. The backend sends the SMS when `OTP_DELIVERY=sms`.
- Do not integrate Fast2SMS, WhatsApp, email, or any other OTP provider in the frontend.
- Do not display, log, or store the OTP code. The API never returns it.
- Do not show a success message that claims a specific channel delivered the code. Say that a code was requested.
- Keep development-only OTP handling (file outbox) out of the production UI.



### B. Blood Matching

- Match blood groups using exact same blood group only.
- Do not implement clinical blood compatibility.
- Do not implement donor eligibility rules.
- Do not infer medical eligibility from verification status.
- Do not use last donation date to decide eligibility.
- Use `bloodGroupMatch` or equivalent wording only when supported by backend data.
- Leave medical suitability decisions to qualified healthcare professionals.



### C. Verification Files

- Display verification metadata only.
- No document upload.
- No S3 integration for verification files.
- No binary/base64 document data.
- No simulated upload workflows.



### D. Backend Is the Source of Truth

- Do not invent API endpoints.
- Do not invent request/response fields.
- Do not invent socket events.
- Do not duplicate backend business logic.
- Do not hardcode resource availability or allocation results.
- Do not use mock data as a substitute for missing backend integration in production.

### E. Do not build — missing from the backend

These screens and behaviors have no API. Leave them out. Do not mock a successful result.

**Resource discovery**

- Blood stays an open emergency request. Do not turn blood into a hospital bed ticket.
- ICU beds, general ward beds, and oxygen are hospital inventory. Patients do not open a generic oxygen or ICU emergency request for those.
- Patients read `GET /api/v1/hospitals/availability`, then create `POST /api/v1/hospitals/requests` for one hospital.
- That hospital accepts or rejects from `GET /api/v1/hospitals/requests/incoming` and `POST /api/v1/hospitals/requests/:requestId/decision`.
- Nearby blood matches still use `GET /api/v1/emergency-requests/:requestId/matches` after a blood request exists.
- `GET /api/v1/emergency-requests/open` is the provider inbox of open blood requests. It is not the hospital bed list.

**Notifications**

- Do not build a notification inbox, unread count, or mark-as-read.
- Do not build SMS, WhatsApp, email, or push-notification settings.
- Socket events may drive toasts and query refresh only. They are not a stored notification list.

**Analytics**

- Do not build Module 12 charts, trends, demand-versus-supply, regional breakdowns, or a geographic heatmap.
- `GET /api/v1/admin/resources` returns inventory sums and request counts by status. Use that summary only. Do not chart data the endpoint does not return.

**Admin**

- Do not build an admin list or filter of all emergency requests. Admin can cancel a request only when the id is already known: `POST /api/v1/admin/requests/:requestId/cancel`.
- Do not build admin donor or provider directories. Review and suspend need an id. There is no list endpoint.
- Do not build user text search. `GET /api/v1/admin/users` filters by `role` and `status`, with pagination.
- Do not build "activate user". The only account action is deactivate.
- Do not build dashboard totals for users, donors, or providers. Those counts are not returned.
- Do not build an admin login bootstrap. The first `ADMIN` or `SUPER_ADMIN` must already exist in the database.

**Medical and files**

- Do not build clinical blood-compatibility UI.
- Do not label a donor "medically eligible" or "compatible". `GET /api/v1/donors/me/eligibility` keeps `medicallyEligible` false until clinical rules exist. Show verification status and exact blood-group match only.
- A donor response does not fulfill a request. Do not show a donor accept as request fulfillment.
- Do not build document upload, file pickers, camera capture, base64 payloads, or S3. Verification forms submit metadata fields only.
- Do not build availability history. No history endpoint exists.

**Also out of scope**

- Background jobs, email, AWS, and deployment dashboards. Part 2 of the backend is not available to the UI.

---



## 5. API Integration Guidelines

Before writing frontend API services, inspect the backend.

Review:

- API routes.
- Controllers and services.
- Request validation schemas.
- Response structures.
- Authentication middleware.
- Role permissions.
- Pagination and filtering.
- Error response formats.
- Socket.IO events.
- Swagger/OpenAPI documentation, if available.

Create an API integration reference:

`docs/FRONTEND_API_INTEGRATION.md`

For every endpoint, document:


| Field          | Description                       |
| -------------- | --------------------------------- |
| Module         | Feature/module name               |
| Method         | HTTP method                       |
| Endpoint       | Actual backend route              |
| Authentication | Required or not                   |
| Role           | Allowed roles                     |
| Request        | Request payload/query parameters  |
| Response       | Actual response structure         |
| Errors         | Expected error responses          |
| Frontend usage | Page/component using the endpoint |


Create a centralized API service layer.

Example organization:

```text
src/services/api/
├── client.js
├── auth.api.js
├── users.api.js
├── donors.api.js
├── providers.api.js
├── resources.api.js
├── requests.api.js
├── allocations.api.js
├── notifications.api.js
├── admin.api.js
└── analytics.api.js
```

Only create service files for modules that exist in the backend.

---



## 6. Design Guidelines

Use a modern emergency-services dashboard design.

Suggested design direction:

- Primary color: deep blue.
- Secondary color: teal.
- Emergency accent: red, used selectively.
- Background: light neutral.
- Cards: clean surfaces with subtle borders.
- Typography: readable and professional.
- Status indicators: consistent colors and labels.

The design should communicate urgency, trust, and clarity.

Prioritize:

1. Fast access to emergency resources.
2. Clear request status.
3. Simple forms.
4. Easy resource discovery.
5. Clear provider and donor information.
6. Accessible mobile experience.

Avoid:

- Overcrowded dashboards.
- Excessive gradients.
- Excessive animations.
- Unnecessary decorative elements.
- Confusing status colors.
- Fake real-time or delivery indicators.

---



## 7. Claude Code Execution Instructions

Follow these instructions throughout development.

### Step 1: Inspect Before Implementing

- Inspect the existing repository.
- Identify whether a frontend already exists.
- Inspect the backend API documentation and implementation.
- Identify all supported roles.
- Identify actual API endpoints and response formats.
- Identify supported Socket.IO events.
- Identify backend functionality that is not yet implemented.
- Report findings before making architectural decisions.

Do not modify the backend unless explicitly requested.

### Step 2: Prepare the Implementation Plan

Create:

`FRONTEND_IMPLEMENTATION_PLAN.md`

Include:

- Project architecture.
- Folder structure.
- Design system.
- Route structure.
- API integration mapping.
- Role-based access matrix.
- Component breakdown.
- Implementation checklist.
- Testing strategy.

Mark each feature as:

- Not Started
- In Progress
- Completed
- Blocked



### Step 3: Implement Incrementally

Work in the following order:

1. Project setup and design system.
2. Routing and layouts.
3. API client and error handling.
4. Authentication.
5. User dashboard.
6. Resource discovery.
7. Emergency request workflow.
8. Donor workflow.
9. Provider workflow.
10. Real-time integration.
11. Notifications.
12. Admin dashboard.
13. Analytics.
14. Testing and production optimization.

Do not attempt to build the entire application in one large implementation.

Complete one module at a time.

### Step 4: Validate Every Module

For each module:

- Verify API integration.
- Verify loading states.
- Verify empty states.
- Verify error handling.
- Verify form validation.
- Verify role permissions.
- Verify responsive layout.
- Add or update tests.
- Update implementation documentation.

Do not mark a module completed if it uses placeholder functionality instead of a working backend integration.

### Step 5: Maintain Documentation

Maintain:

- `FRONTEND_IMPLEMENTATION_PLAN.md`
- `docs/FRONTEND_API_INTEGRATION.md`
- `docs/FRONTEND_COMPONENTS.md`
- `docs/FRONTEND_ROUTES.md`
- `README.md`

Update documentation whenever routes, components, API integrations, or workflows change.

---



## 8. Definition of Done

The frontend is considered complete when:

- All implemented screens integrate with actual backend APIs.
- Authentication and role-based navigation work.
- Users can discover available resources.
- Users can create and track emergency requests.
- Donor and provider workflows work as supported by the backend.
- Admin workflows respect backend permissions.
- Real-time features work against actual backend socket events where available.
- Loading, error, and empty states are implemented.
- The application is responsive.
- Nothing in section 4.E has been built or mocked, including the public resource catalog, notification inbox, analytics, unsupported admin screens, medical-eligibility claims, and file upload.
- Tests pass.
- Production build succeeds.
- Documentation is up to date.

**Final instruction:** Build a maintainable frontend that accurately reflects the existing backend. If a required feature or API is missing, document it as blocked and report what is missing. Never silently invent backend functionality or simulate a successful production workflow.