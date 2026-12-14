# Google Maps API dependencies

Frontend map work uses only existing HemoGrid APIs. The gaps below block full nearby discovery as described in `Map_integration.md`. No mock endpoints or hard-coded locations were added.

## Existing APIs used by the map

| Need | Endpoint | Notes |
| --- | --- | --- |
| Hospital markers + details | `GET /api/v1/hospitals/availability` | Returns `location.longitude` / `location.latitude`, name, address, ICU/ward/oxygen, `updatedAt`, `verificationStatus`. Auth required. Not radius-filtered server-side; the map filters by distance client-side. |
| Request-scoped nearby donors + providers | `GET /api/v1/emergency-requests/:requestId/matches?radiusMeters=` | Owner/admin only. Uses MongoDB `$geoNear` on donor and provider `2dsphere` indexes. Exact blood group for donors. Auth required. |
| Emergency request location / blood group | `GET /api/v1/emergency-requests/:requestId` | Needed as the search origin when matching donors/providers. |
| Saved user location | `GET /api/v1/users/me` | Optional search origin when authorized. |

## Coordinate conventions (confirmed)

- MongoDB GeoJSON and internal storage: `[longitude, latitude]`.
- API DTOs already expose `{ longitude, latitude }`.
- Google Maps expects `{ lat, lng }` → `lat = latitude`, `lng = longitude`.

## Missing backend capabilities

### 1. Standalone nearby resource search

There is no authenticated endpoint of the form:

`GET /api/v1/resources/nearby?longitude=&latitude=&radiusMeters=&types=&bloodGroup=`

Required for map search without creating an emergency request. Should return opted-in donors (privacy-safe), verified hospitals, blood banks, and other providers within the radius, sorted by distance, with pagination.

### 2. Privacy-preserving donor map positions

`GET /emergency-requests/:requestId/matches` intentionally omits donor coordinates, names, phones, and addresses (see integration tests). Donors therefore cannot be plotted as markers.

Needed response fields (example):

```json
{
  "id": "...",
  "bloodGroup": "O+",
  "distanceMeters": 1200,
  "verificationStatus": "VERIFIED",
  "available": true,
  "approximateLocation": { "longitude": 85.82, "latitude": 20.29 },
  "locality": "Ward 12"
}
```

`approximateLocation` must be server-jittered or cell-snapped. Exact home coordinates must not be returned. Display name only if explicitly authorized.

### 3. Public / authenticated provider directory by category

There is no list of verified `BLOOD_BANK` or `OXYGEN_SUPPLIER` providers with locations outside request matching. Hospitals appear only when they have published `FacilityAvailability`.

Needed for blood-bank and “other resource” filters on the free map (no `requestId`).

### 4. Server-side radius filter for hospital availability

`GET /hospitals/availability` returns all published facilities. A `longitude`, `latitude`, `radiusMeters` query (or a dedicated nearby hospital route) would avoid shipping the full set and computing distance only in the browser.

## Privacy rules the frontend already follows

- Does not invent donor coordinates.
- Does not show donor phone, email, or exact address.
- Does not claim clinical compatibility or medical eligibility.
- Does not treat stale or missing inventory as currently available without the values returned by the API.
- Does not hard-code resource locations.

## Suggested backend follow-ups (not implemented)

1. Add approximate donor location (and optional locality) to the matches serializer.
2. Add `GET /resources/nearby` (or separate donor/provider nearby routes) with 2dsphere queries, filters, and pagination.
3. Optionally add geo query params to `GET /hospitals/availability`.
