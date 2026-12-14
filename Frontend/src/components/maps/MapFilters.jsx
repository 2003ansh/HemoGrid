import { SEARCH_RADII_METERS } from "../../utils/geo";
import { BLOOD_GROUPS } from "../../utils/helpers";

export function MapFilters({
  filters,
  onChange,
  radiusMeters,
  onRadiusChange,
  locationQuery,
  onLocationQueryChange,
  onSearchLocation,
  onUseMyLocation,
  permission,
  requestOptions = [],
  requestId,
  onRequestChange,
  viewMode,
  onViewModeChange,
  compact = false,
}) {
  const setFlag = (key) => (event) => onChange({ ...filters, [key]: event.target.checked });

  return (
    <div className={`map-filters${compact ? " is-compact" : ""}`}>
      <label className="map-filter-field">
        Search location
        <div className="map-filter-row">
          <input
            type="search"
            value={locationQuery}
            onChange={(event) => onLocationQueryChange(event.target.value)}
            placeholder="City, area, or landmark"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onSearchLocation();
              }
            }}
          />
          <button type="button" className="map-secondary-btn" onClick={onSearchLocation}>
            Go
          </button>
        </div>
      </label>

      <button type="button" className="map-secondary-btn map-full-btn" onClick={onUseMyLocation}>
        Use current location
      </button>
      {permission === "denied" && (
        <p className="map-hint">Location permission denied. Choose a place above or drag the search pin.</p>
      )}
      {permission === "unsupported" && (
        <p className="map-hint">This browser cannot share location. Enter a place or drag the search pin.</p>
      )}

      <label className="map-filter-field">
        Search radius
        <select value={radiusMeters} onChange={(event) => onRadiusChange(Number(event.target.value))}>
          {SEARCH_RADII_METERS.map((radius) => (
            <option key={radius} value={radius}>
              {radius / 1000} km
            </option>
          ))}
        </select>
      </label>

      <fieldset className="map-filter-group">
        <legend>Show on map</legend>
        <label>
          <input type="checkbox" checked={filters.hospitals} onChange={setFlag("hospitals")} />
          Hospitals
        </label>
        <label>
          <input type="checkbox" checked={filters.bloodBanks} onChange={setFlag("bloodBanks")} />
          Blood banks
        </label>
        <label>
          <input type="checkbox" checked={filters.donors} onChange={setFlag("donors")} />
          Donors
        </label>
        <label>
          <input type="checkbox" checked={filters.otherProviders} onChange={setFlag("otherProviders")} />
          Other providers
        </label>
      </fieldset>

      <label className="map-filter-field">
        Blood group filter
        <select
          value={filters.bloodGroup}
          onChange={(event) => onChange({ ...filters, bloodGroup: event.target.value })}
        >
          <option value="">Any (hospitals / banks)</option>
          {BLOOD_GROUPS.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
      </label>

      {requestOptions.length > 0 && (
        <label className="map-filter-field">
          Blood request (for donor search)
          <select value={requestId || ""} onChange={(event) => onRequestChange(event.target.value || null)}>
            <option value="">None — hospitals only</option>
            {requestOptions.map((request) => (
              <option key={request.id} value={request.id}>
                {request.bloodGroup} · {request.status}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="map-view-toggle" role="group" aria-label="View mode">
        <button
          type="button"
          className={viewMode === "map" ? "is-active" : ""}
          onClick={() => onViewModeChange("map")}
        >
          Map
        </button>
        <button
          type="button"
          className={viewMode === "list" ? "is-active" : ""}
          onClick={() => onViewModeChange("list")}
        >
          List
        </button>
      </div>
    </div>
  );
}
