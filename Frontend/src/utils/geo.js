/** Earth radius in meters (mean). */
const EARTH_RADIUS_M = 6371000;

/**
 * Convert API / GeoJSON-style coords to Google Maps LatLngLiteral.
 * GeoJSON and HemoGrid DTOs use longitude first; Maps uses { lat, lng }.
 */
export function toLatLng(location) {
  if (!location) return null;
  if (Number.isFinite(location.lat) && Number.isFinite(location.lng)) {
    return { lat: location.lat, lng: location.lng };
  }
  if (Number.isFinite(location.latitude) && Number.isFinite(location.longitude)) {
    return { lat: location.latitude, lng: location.longitude };
  }
  if (Array.isArray(location.coordinates) && location.coordinates.length === 2) {
    const [longitude, latitude] = location.coordinates;
    if (Number.isFinite(longitude) && Number.isFinite(latitude)) {
      return { lat: latitude, lng: longitude };
    }
  }
  return null;
}

export function haversineMeters(a, b) {
  if (!a || !b) return Number.POSITIVE_INFINITY;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLat = lat2 - lat1;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(meters) {
  const value = Number(meters);
  if (!Number.isFinite(value)) return "Distance unknown";
  if (value < 1000) return `${Math.round(value)} m`;
  return `${(value / 1000).toFixed(1)} km`;
}

export const SEARCH_RADII_METERS = [1000, 5000, 10000, 25000, 50000];

/** Default map center (Bhubaneswar) when no user/request location is available. */
export const FALLBACK_CENTER = { lat: 20.2961, lng: 85.8245 };
