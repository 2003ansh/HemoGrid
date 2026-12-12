export function toGeoPoint({ longitude, latitude }) {
  return { type: 'Point', coordinates: [longitude, latitude] };
}
