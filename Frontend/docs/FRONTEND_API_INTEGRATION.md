# Frontend API integration

Base URL is `VITE_API_BASE_URL`; bearer tokens are added centrally by `src/services/api/client.js`. The server was not reachable during implementation, so exact request and response schemas must be reconciled with `/api/v1/docs/openapi.json` before release.

| Module | Method and endpoint | Auth | UI usage |
| --- | --- | --- | --- |
| Auth | POST `/auth/otp/request`, `/auth/otp/verify`, `/auth/logout` | Public / Bearer | Login and sign out |
| User | GET/PATCH `/users/me` | Bearer | Profile |
| Requests | GET/POST `/emergency-requests`; GET `/emergency-requests/:id`; POST `/:id/cancel` | Bearer | Dashboard and request workflow |
| Same-group matches | GET `/emergency-requests/:id/matches?radiusMeters=` | Bearer, request owner | Blood request details. See the contract below. |
| Provider inbox | GET `/emergency-requests/open` | Bearer | Provider center |
| Donor | GET/POST/PATCH `/donors`, `/donors/me` | Bearer | Donor center |
| Provider | GET/POST/PATCH `/providers`, `/providers/me` | Bearer | Provider center |
| Admin | GET `/admin/users`, `/admin/resources`, `/admin/audit-logs` | Admin | Administration |

Unsupported deliberately: public provider/resource discovery, notification inbox, charts/heatmaps, document uploads, donor medical-eligibility claims, provider/donor admin directories, and admin request lists.

## Same-group matches

`GET /api/v1/emergency-requests/:requestId/matches`

Query: `radiusMeters` optional, integer from 100 through 50000. The server default is 10000 when the query is omitted. The server searches from the emergency request location with MongoDB `$geoNear` on the donor `2dsphere` index. Donors are limited to the same `bloodGroup`, `available: true`, an active account, and `appearInDonorSearch` not false. The requester is excluded. Results are ordered by `distanceMeters` ascending and capped at 50. There is no page parameter.

The UI calls this only for a blood request and displays `bloodGroup`, server `distanceMeters`, `verificationStatus`, and `available`. It does not display `medicallyEligible` or `clinicalEligibility`.

Not returned, so the UI does not show or invent them:

- Donor name
- Locality or address
- Donor coordinates, so there is no map of donors
- Phone, email, or another contact action
- A donor profile route for the requester
- Pagination

Provider rows in the same response are a separate inventory match. They are not rendered in Same-Group Matches.
