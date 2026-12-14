# HemoGrid — Google Maps Integration Implementation

Implement a Google Maps-based nearby resource discovery feature in the existing HemoGrid React frontend.

## Objective

Users should be able to open an interactive Google Map and discover nearby:

1. Registered blood donors.
2. Participating hospitals.
3. Participating blood banks.
4. Other supported emergency resource providers.

Use the existing backend location data and geospatial APIs.

## 1. Initial repository inspection

Before coding:

- Inspect the existing frontend architecture.
- Inspect the backend donor and hospital models.
- Inspect existing location fields and GeoJSON structure.
- Inspect existing 2dsphere indexes.
- Inspect nearby donor and hospital APIs.
- Inspect authentication and authorization requirements.
- Identify the actual response structures and coordinate formats.

Do not invent API endpoints or modify backend code without reporting the missing functionality first.

## 2. Google Maps integration

Use:

- Google Maps JavaScript API.
- @googlemaps/js-api-loader.
- AdvancedMarkerElement.
- @googlemaps/markerclusterer.

Use environment variables:

VITE_GOOGLE_MAPS_API_KEY
VITE_GOOGLE_MAP_ID

Do not hardcode API keys.

Use a restricted Google Maps API key and configure allowed website referrers.

## 3. Map interface

Create a responsive Nearby Resources Map page.

Features:

- Interactive Google Map.
- Current location button.
- Search location.
- Search radius selector.
- Donors filter.
- Hospitals filter.
- Blood banks filter.
- Resource-specific filters.
- Map/list view toggle.
- Search this area button.
- Selected marker information panel.
- Marker clustering.
- Loading, empty and error states.

Use different marker designs for:

- Blood donors.
- Hospitals.
- Blood banks.
- Other resource providers.

Do not overload the map with unnecessary information.

## 4. Donor discovery

When the user selects a blood group or opens a blood emergency request:

- Obtain the requested blood group from the actual backend request data.
- Fetch registered donors matching the exact same blood group.
- Use the backend's existing 2dsphere search.
- Sort results by geographical distance.
- Display only opted-in and authorized donor records.
- Show the distance returned by the backend.

Donor marker details may include:

- Display name.
- Blood group.
- Approximate locality.
- Distance.
- Verification status.
- Availability status, if confirmed.

Do not show private phone numbers, email addresses or exact home addresses unless explicitly authorized.

Do not expose exact donor coordinates in public responses. Use a privacy-preserving approximate location.

Do not implement medical compatibility or donor eligibility.

## 5. Hospital discovery

Display participating hospital markers using the hospital's registered location.

When a hospital marker is selected, display:

- Hospital name.
- Address.
- Available resource categories.
- Resource availability where provided.
- Last availability update.
- Authorized contact details.
- Directions action.

Do not show stale or unverified inventory as currently available.

## 6. Location handling

- Request browser geolocation permission.
- Handle permission denial.
- Provide manual location selection.
- Use the saved user location when available and authorized.
- Avoid repeatedly requesting browser location.
- Allow the user to change search location.
- Trigger backend search when location or radius changes.

MongoDB GeoJSON stores coordinates as [longitude, latitude].

Google Maps uses { lat, lng }.

Convert coordinates correctly:

lat = coordinates[1]
lng = coordinates[0]

Never reverse the coordinate order.

## 7. API integration

Inspect existing backend endpoints first.

Use the actual existing APIs for nearby donor and hospital discovery.

If a required endpoint is missing, document the exact backend dependency in a file named:

docs/GOOGLE_MAPS_API_DEPENDENCIES.md

Do not create mock APIs or hardcode locations.

Keep API integration inside the existing centralized API service layer.

## 8. User experience

Desktop:
- Map as the main area.
- Filter sidebar.
- Selected resource details panel.

Mobile:
- Full-screen map.
- Floating filter button.
- Current location control.
- Bottom sheet with selected resource details.
- Draggable or expandable nearby results panel.
- Map/list toggle.

Make the interface consistent with the existing HemoGrid design system.

## 9. Performance

- Use marker clustering.
- Fetch results only for the selected search area.
- Debounce map movement.
- Avoid API calls for every small map movement.
- Cancel or ignore stale requests.
- Paginate large result sets.
- Clean up map listeners and markers when components unmount.

## 10. Definition of done

- Google Maps loads successfully.
- Real backend donor locations are displayed.
- Real participating hospital locations are displayed.
- Filters work.
- Marker details work.
- Search radius works.
- Location permission handling works.
- Mobile map experience works.
- Privacy rules are respected.
- No mock resource data is used.
- Existing backend business logic remains unchanged.
- Tests and production build pass.

Implement the map incrementally. First complete repository inspection and API mapping, then build the basic map, followed by donor markers, hospital markers, filters, and mobile interactions.