import { importLibrary, setOptions } from "@googlemaps/js-api-loader";

let configured = false;
let loadPromise = null;

export function getMapsApiKey() {
  return import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
}

export function getMapId() {
  return import.meta.env.VITE_GOOGLE_MAP_ID || "";
}

function ensureOptions() {
  const apiKey = getMapsApiKey();
  if (!apiKey) {
    throw new Error("Set VITE_GOOGLE_MAPS_API_KEY in the frontend environment.");
  }
  if (!configured) {
    setOptions({
      key: apiKey,
      v: "weekly",
      libraries: ["places", "marker", "geocoding"],
    });
    configured = true;
  }
}

/**
 * Loads the Maps JS API (v2 functional loader) and resolves with the global `google` namespace.
 */
export function loadGoogleMaps() {
  if (!loadPromise) {
    loadPromise = (async () => {
      ensureOptions();
      await Promise.all([importLibrary("maps"), importLibrary("marker"), importLibrary("geocoding")]);
      if (!globalThis.google?.maps) {
        throw new Error("Google Maps failed to initialize.");
      }
      return globalThis.google;
    })().catch((error) => {
      loadPromise = null;
      throw error;
    });
  }
  return loadPromise;
}
