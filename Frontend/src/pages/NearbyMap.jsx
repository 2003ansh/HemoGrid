import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Filter, MapPin, X } from "lucide-react";
import { toast } from "sonner";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { GoogleMapView } from "../components/maps/GoogleMapView";
import { MapFilters } from "../components/maps/MapFilters";
import { ResourceDetails } from "../components/maps/ResourceDetails";
import { ResourceList } from "../components/maps/ResourceList";
import { kindForProviderCategory } from "../components/maps/markerStyles";
import { useMapLocation } from "../hooks/useMapLocation";
import { hospitalsApi } from "../services/api/hospitals.api";
import { requestsApi } from "../services/api/requests.api";
import { errorMessage } from "../services/api/client";
import { getMapsApiKey, loadGoogleMaps } from "../services/maps/loader";
import { haversineMeters, toLatLng } from "../utils/geo";
import { list, unwrap } from "../utils/helpers";

const DEFAULT_FILTERS = {
  hospitals: true,
  bloodBanks: true,
  donors: true,
  otherProviders: true,
  bloodGroup: "",
};

function openBloodRequests(items) {
  return items.filter(
    (request) =>
      request.category === "BLOOD" &&
      request.bloodGroup &&
      ["PENDING", "MATCHING", "PARTIALLY_FULFILLED"].includes(request.status),
  );
}

export function NearbyMap() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestId = searchParams.get("requestId");

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [radiusMeters, setRadiusMeters] = useState(10000);
  const [locationQuery, setLocationQuery] = useState("");
  const [viewMode, setViewMode] = useState("map");
  const [selectedId, setSelectedId] = useState(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mapReadyError, setMapReadyError] = useState(null);
  const [searchCenter, setSearchCenter] = useState(null);
  const [pendingAreaCenter, setPendingAreaCenter] = useState(null);
  const appliedRequestRef = useRef(null);

  const location = useMapLocation();
  const activeCenter = searchCenter || location.center;

  useEffect(() => {
    if (!getMapsApiKey()) {
      setMapReadyError("Set VITE_GOOGLE_MAPS_API_KEY (and preferably VITE_GOOGLE_MAP_ID) in Frontend/.env.");
      return;
    }
    loadGoogleMaps()
      .then(() => setMapReadyError(null))
      .catch((error) => setMapReadyError(error.message || "Google Maps failed to load."));
  }, []);

  const hospitalsQuery = useQuery({
    queryKey: ["hospital-availability"],
    queryFn: hospitalsApi.availability,
  });

  const requestsQuery = useQuery({
    queryKey: ["requests"],
    queryFn: () => requestsApi.list(),
  });

  const requestQuery = useQuery({
    queryKey: ["request", requestId],
    queryFn: () => requestsApi.get(requestId),
    enabled: Boolean(requestId),
  });

  const matchesQuery = useQuery({
    queryKey: ["matches", requestId, radiusMeters],
    queryFn: () => requestsApi.matches(requestId, radiusMeters),
    enabled: Boolean(requestId),
  });

  const request = unwrap(requestQuery.data);
  const requestLocation = toLatLng(request?.location);

  useEffect(() => {
    if (!requestId || !requestLocation) return;
    if (appliedRequestRef.current === requestId) return;
    appliedRequestRef.current = requestId;
    location.setManualCenter(requestLocation, "request");
    setSearchCenter(requestLocation);
    if (request.bloodGroup) {
      setFilters((current) => ({ ...current, bloodGroup: request.bloodGroup }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, requestLocation?.lat, requestLocation?.lng, request?.bloodGroup, location.setManualCenter]);

  useEffect(() => {
    if (!location.center) return;
    if (location.source === "browser" || location.source === "profile" || !searchCenter) {
      setSearchCenter(location.center);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.center.lat, location.center.lng, location.source]);

  const bloodRequestOptions = useMemo(
    () =>
      openBloodRequests(list(requestsQuery.data)).map((item) => ({
        id: item.id || item._id,
        bloodGroup: item.bloodGroup,
        status: item.status,
      })),
    [requestsQuery.data],
  );

  const resources = useMemo(() => {
    const center = activeCenter;
    const items = [];

    if (filters.hospitals) {
      for (const hospital of list(hospitalsQuery.data)) {
        const position = toLatLng(hospital.location);
        if (!position) continue;
        const distanceMeters = haversineMeters(center, position);
        if (distanceMeters > radiusMeters) continue;
        items.push({
          id: `hospital:${hospital.providerId}`,
          kind: "hospital",
          name: hospital.name,
          address: hospital.address,
          position,
          distanceMeters,
          verificationStatus: hospital.verificationStatus,
          icu: hospital.icu,
          generalWard: hospital.generalWard,
          oxygen: hospital.oxygen,
          updatedAt: hospital.updatedAt,
          title: hospital.name,
        });
      }
    }

    const matchData = unwrap(matchesQuery.data);
    if (matchData) {
      if (filters.donors) {
        for (const donor of matchData.donors || []) {
          if (filters.bloodGroup && donor.bloodGroup !== filters.bloodGroup) continue;
          items.push({
            id: `donor:${donor.id}`,
            kind: "donor",
            bloodGroup: donor.bloodGroup,
            distanceMeters: donor.distanceMeters,
            verificationStatus: donor.verificationStatus,
            available: donor.available,
            // No position: backend omits donor coordinates by design.
            title: `Donor ${donor.bloodGroup}`,
          });
        }
      }

      for (const provider of matchData.providers || []) {
        const kind = kindForProviderCategory(provider.category);
        if (kind === "blood_bank" && !filters.bloodBanks) continue;
        if (kind === "hospital" && !filters.hospitals) continue;
        if (kind === "provider" && !filters.otherProviders) continue;

        const position = toLatLng(provider.location);
        if (!position) continue;
        const distanceMeters =
          provider.distanceMeters ?? haversineMeters(center, position);
        if (distanceMeters > radiusMeters) continue;

        const already = items.some(
          (item) => item.kind === "hospital" && item.id === `hospital:${provider.id}`,
        );
        if (already && kind === "hospital") {
          const existing = items.find((item) => item.id === `hospital:${provider.id}`);
          if (existing) existing.resources = provider.resources;
          continue;
        }

        items.push({
          id: `${kind}:${provider.id}`,
          kind,
          name: provider.name,
          address: provider.address,
          position,
          distanceMeters,
          resources: provider.resources,
          category: provider.category,
          title: provider.name,
        });
      }
    }

    return items.sort((a, b) => (a.distanceMeters ?? 1e12) - (b.distanceMeters ?? 1e12));
  }, [
    activeCenter,
    filters,
    hospitalsQuery.data,
    matchesQuery.data,
    radiusMeters,
  ]);

  const mapMarkers = useMemo(
    () =>
      resources
        .filter((item) => item.position)
        .map((item) => ({
          id: item.id,
          position: item.position,
          kind: item.kind,
          title: item.title,
        })),
    [resources],
  );

  const selected = resources.find((item) => item.id === selectedId) || null;
  const areaDrift =
    pendingAreaCenter &&
    activeCenter &&
    haversineMeters(pendingAreaCenter, activeCenter) > Math.max(250, radiusMeters * 0.08);

  const onIdleCenter = useCallback((next) => {
    setPendingAreaCenter(next);
  }, []);

  const searchThisArea = () => {
    if (!pendingAreaCenter) return;
    setSearchCenter(pendingAreaCenter);
    location.setManualCenter(pendingAreaCenter, "manual");
    setPendingAreaCenter(null);
  };

  const searchLocation = async () => {
    const query = locationQuery.trim();
    if (!query) return toast.error("Enter a place to search.");
    if (!getMapsApiKey()) return toast.error("Google Maps API key is not configured.");
    try {
      const google = await loadGoogleMaps();
      const geocoder = new google.maps.Geocoder();
      const result = await geocoder.geocode({ address: query });
      const place = result.results?.[0];
      if (!place?.geometry?.location) {
        toast.error("No matching place found.");
        return;
      }
      const next = {
        lat: place.geometry.location.lat(),
        lng: place.geometry.location.lng(),
      };
      setSearchCenter(next);
      location.setManualCenter(next, "manual");
      setPendingAreaCenter(null);
    } catch (error) {
      toast.error(errorMessage(error) || "Place search failed.");
    }
  };

  const setRequestId = (nextId) => {
    const params = new URLSearchParams(searchParams);
    if (nextId) params.set("requestId", nextId);
    else params.delete("requestId");
    setSearchParams(params, { replace: true });
    appliedRequestRef.current = null;
  };

  const hospitalsLoading = hospitalsQuery.isLoading;
  const hospitalsError = hospitalsQuery.error;
  const matchesLoading = Boolean(requestId) && matchesQuery.isLoading;
  const matchesError = requestId ? matchesQuery.error : null;

  return (
    <Shell>
      <div className="nearby-map-page">
        <div className="heading nearby-map-heading">
          <div>
            <p className="eyebrow">DISCOVERY</p>
            <h1>Nearby resources</h1>
            <p>
              Hospitals from published availability
              {requestId ? "; donors and matched providers from your blood request." : "."}
            </p>
          </div>
          <div className="nearby-map-heading-actions">
            <button type="button" className="map-secondary-btn mobile-only" onClick={() => setMobileFiltersOpen(true)}>
              <Filter size={16} /> Filters
            </button>
            {areaDrift && (
              <button type="button" onClick={searchThisArea}>
                <MapPin size={16} /> Search this area
              </button>
            )}
          </div>
        </div>

        {mapReadyError && (
          <div className="panel map-setup-banner">
            <b>Google Maps setup</b>
            <p>{mapReadyError}</p>
            <p className="map-hint">
              Restrict the key by HTTP referrer. Advanced markers work best with a Map ID from Google Cloud.
            </p>
          </div>
        )}

        <div className={`nearby-map-layout${viewMode === "list" ? " list-mode" : ""}`}>
          <aside className="nearby-map-sidebar desktop-only">
            <MapFilters
              filters={filters}
              onChange={setFilters}
              radiusMeters={radiusMeters}
              onRadiusChange={setRadiusMeters}
              locationQuery={locationQuery}
              onLocationQueryChange={setLocationQuery}
              onSearchLocation={searchLocation}
              onUseMyLocation={() => {
                location.useBrowserLocation();
                // Search center updates when browser location resolves via effect below.
              }}
              permission={location.permission}
              requestOptions={bloodRequestOptions}
              requestId={requestId}
              onRequestChange={setRequestId}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
            <ResourceDetails item={selected} onClose={() => setSelectedId(null)} />
          </aside>

          <section className="nearby-map-main">
            {viewMode === "map" && !mapReadyError && (
              <div className="nearby-map-canvas">
                <GoogleMapView
                  center={activeCenter}
                  searchCenter={activeCenter}
                  markers={mapMarkers}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onIdleCenter={onIdleCenter}
                />
                <div className="map-floating-controls">
                  <button
                    type="button"
                    className="map-secondary-btn"
                    onClick={() => {
                      location.useBrowserLocation();
                    }}
                    aria-label="Current location"
                  >
                    <MapPin size={16} />
                  </button>
                  {areaDrift && (
                    <button type="button" onClick={searchThisArea}>
                      Search this area
                    </button>
                  )}
                </div>
              </div>
            )}

            {(viewMode === "list" || selected) && (
              <div className={`nearby-map-sheet${viewMode === "list" ? " expanded" : ""}`}>
                <div className="nearby-map-sheet-handle" aria-hidden="true" />
                {viewMode === "list" ? (
                  <>
                    <div className="nearby-map-sheet-header">
                      <b>{resources.length} nearby</b>
                      <button type="button" className="link" onClick={() => setViewMode("map")}>
                        Map
                      </button>
                    </div>
                    {hospitalsLoading || matchesLoading ? (
                      <Loading />
                    ) : hospitalsError ? (
                      <ErrorState error={hospitalsError} />
                    ) : matchesError ? (
                      <ErrorState error={matchesError} />
                    ) : (
                      <ResourceList items={resources} selectedId={selectedId} onSelect={setSelectedId} />
                    )}
                  </>
                ) : (
                  <ResourceDetails item={selected} onClose={() => setSelectedId(null)} />
                )}
              </div>
            )}

            {viewMode === "map" && (
              <div className="nearby-map-results desktop-only">
                {hospitalsLoading || matchesLoading ? (
                  <Loading />
                ) : hospitalsError ? (
                  <ErrorState error={hospitalsError} />
                ) : matchesError ? (
                  <ErrorState error={matchesError} />
                ) : (
                  <ResourceList items={resources} selectedId={selectedId} onSelect={setSelectedId} />
                )}
                {!requestId && filters.donors && (
                  <p className="map-hint">
                    Donor search needs an open blood request (select one in filters) until a standalone nearby
                    donors API exists.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>

        {mobileFiltersOpen && (
          <div className="map-mobile-filters" role="dialog" aria-label="Map filters">
            <div className="map-mobile-filters-panel">
              <header>
                <b>Filters</b>
                <button type="button" className="link" onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters">
                  <X size={18} />
                </button>
              </header>
              <MapFilters
                compact
                filters={filters}
                onChange={setFilters}
                radiusMeters={radiusMeters}
                onRadiusChange={setRadiusMeters}
                locationQuery={locationQuery}
                onLocationQueryChange={setLocationQuery}
                onSearchLocation={() => {
                  searchLocation();
                  setMobileFiltersOpen(false);
                }}
                onUseMyLocation={() => {
                  location.useBrowserLocation();
                  setMobileFiltersOpen(false);
                }}
                permission={location.permission}
                requestOptions={bloodRequestOptions}
                requestId={requestId}
                onRequestChange={(id) => {
                  setRequestId(id);
                  setMobileFiltersOpen(false);
                }}
                viewMode={viewMode}
                onViewModeChange={(mode) => {
                  setViewMode(mode);
                  setMobileFiltersOpen(false);
                }}
              />
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
