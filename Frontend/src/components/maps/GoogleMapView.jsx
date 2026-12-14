import { useEffect, useRef } from "react";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import { getMapId, loadGoogleMaps } from "../../services/maps/loader";
import { createMarkerContent, MARKER_KINDS } from "./markerStyles";

function clearMarkers(markers) {
  markers.forEach((marker) => {
    if (marker.map !== undefined) marker.map = null;
    else marker.setMap?.(null);
  });
}

const DARK_MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#171923" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#cbd5e1" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#171923" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#3f4658" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#222634" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#182c2a" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2a3040" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#171923" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#101827" }] },
];

const PIN_PATH = "M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7z";

/**
 * Imperative Google Map host. Owns map instance, markers, and clustering.
 * Prefer AdvancedMarkerElement when VITE_GOOGLE_MAP_ID is set; otherwise classic Markers.
 * markers: [{ id, position: {lat,lng}, kind, title }]
 */
export function GoogleMapView({
  center,
  zoom = 13,
  markers = [],
  selectedId = null,
  onSelect,
  onIdleCenter,
  searchCenter,
  className = "",
  dark = false,
}) {
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const clustererRef = useRef(null);
  const searchMarkerRef = useRef(null);
  const idleTimerRef = useRef(null);
  const onIdleCenterRef = useRef(onIdleCenter);
  const onSelectRef = useRef(onSelect);
  const googleRef = useRef(null);

  useEffect(() => {
    onIdleCenterRef.current = onIdleCenter;
  }, [onIdleCenter]);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    let idleListener = null;

    async function boot() {
      const google = await loadGoogleMaps();
      if (cancelled || !hostRef.current) return;
      googleRef.current = google;

      // Styled dashboard maps use the local dark style instead of a cloud Map ID.
      const mapId = dark ? "" : getMapId();
      const map = new google.maps.Map(hostRef.current, {
        center,
        zoom,
        ...(mapId ? { mapId } : {}),
        ...(dark ? { styles: DARK_MAP_STYLES } : {}),
        disableDefaultUI: true,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: "greedy",
      });
      mapRef.current = map;

      idleListener = map.addListener("idle", () => {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = setTimeout(() => {
          const next = map.getCenter();
          if (!next || !onIdleCenterRef.current) return;
          onIdleCenterRef.current({ lat: next.lat(), lng: next.lng() });
        }, 450);
      });
    }

    boot().catch(() => {});

    return () => {
      cancelled = true;
      clearTimeout(idleTimerRef.current);
      if (idleListener) idleListener.remove();
      clustererRef.current?.clearMarkers?.();
      clearMarkers(markersRef.current);
      markersRef.current = [];
      if (searchMarkerRef.current) {
        if (searchMarkerRef.current.map !== undefined) searchMarkerRef.current.map = null;
        else searchMarkerRef.current.setMap?.(null);
        searchMarkerRef.current = null;
      }
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;
    map.panTo(center);
    // Intentionally depend on lat/lng primitives to avoid object identity churn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center?.lat, center?.lng]);

  useEffect(() => {
    let cancelled = false;

    async function syncMarkers() {
      const google = googleRef.current || (await loadGoogleMaps());
      googleRef.current = google;
      const map = mapRef.current;
      if (cancelled || !map) return;

      clustererRef.current?.clearMarkers?.();
      clearMarkers(markersRef.current);
      markersRef.current = [];

      const mapId = dark ? "" : getMapId();
      const usable = markers.filter(
        (item) => item?.position && Number.isFinite(item.position.lat) && Number.isFinite(item.position.lng),
      );

      let nextMarkers;
      if (mapId) {
        const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");
        nextMarkers = usable.map((item) => {
          const marker = new AdvancedMarkerElement({
            map,
            position: item.position,
            title: item.title || "",
            content: createMarkerContent(item.kind, { selected: item.id === selectedId }),
            gmpClickable: true,
          });
          marker.addEventListener("gmp-click", () => onSelectRef.current?.(item.id));
          return marker;
        });
      } else {
        nextMarkers = usable.map((item) => {
          const style = MARKER_KINDS[item.kind] || MARKER_KINDS.provider;
          const marker = new google.maps.Marker({
            map,
            position: item.position,
            title: item.title || "",
            label: {
              text: style.short,
              color: item.kind === "hospital" ? "#fff" : style.color,
              fontWeight: "700",
            },
            icon: {
              path: PIN_PATH,
              anchor: new google.maps.Point(12, 22),
              labelOrigin: new google.maps.Point(12, 9),
              scale: item.id === selectedId ? 1.3 : 1.15,
              fillColor: style.bg,
              fillOpacity: 1,
              strokeColor: "#fff",
              strokeWeight: 1.5,
            },
          });
          marker.addListener("click", () => onSelectRef.current?.(item.id));
          return marker;
        });
      }

      markersRef.current = nextMarkers;
      clustererRef.current = new MarkerClusterer({ map, markers: nextMarkers });
    }

    syncMarkers().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [dark, markers, selectedId]);

  useEffect(() => {
    let cancelled = false;

    async function syncSearchPin() {
      const google = googleRef.current || (await loadGoogleMaps());
      googleRef.current = google;
      const map = mapRef.current;
      if (cancelled || !map || !searchCenter) return;

      const mapId = dark ? "" : getMapId();
      if (searchMarkerRef.current) {
        if (searchMarkerRef.current.position !== undefined) {
          searchMarkerRef.current.position = searchCenter;
        } else {
          searchMarkerRef.current.setPosition(searchCenter);
        }
        return;
      }

      if (mapId) {
        const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");
        const marker = new AdvancedMarkerElement({
          map,
          position: searchCenter,
          title: "Search center",
          content: createMarkerContent("search"),
          gmpDraggable: true,
        });
        marker.addEventListener("dragend", (event) => {
          const pos = event.target.position;
          if (!pos) return;
          const lat = typeof pos.lat === "function" ? pos.lat() : pos.lat;
          const lng = typeof pos.lng === "function" ? pos.lng() : pos.lng;
          onIdleCenterRef.current?.({ lat, lng });
        });
        searchMarkerRef.current = marker;
      } else {
        const marker = new google.maps.Marker({
          map,
          position: searchCenter,
          title: "Search center",
          draggable: true,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: "#5b21b6",
            fillOpacity: 1,
            strokeColor: "#fff",
            strokeWeight: 2,
          },
        });
        marker.addListener("dragend", () => {
          const pos = marker.getPosition();
          if (!pos) return;
          onIdleCenterRef.current?.({ lat: pos.lat(), lng: pos.lng() });
        });
        searchMarkerRef.current = marker;
      }
    }

    syncSearchPin().catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchCenter?.lat, searchCenter?.lng]);

  return (
    <div
      ref={hostRef}
      className={`google-map-host ${className}`.trim()}
      role="application"
      aria-label="Nearby resources map"
    />
  );
}
