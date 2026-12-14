import { formatDistance } from "../../utils/geo";
import { MARKER_KINDS } from "./markerStyles";

function DirectionsLink({ position, label }) {
  if (!position) return null;
  const url = `https://www.google.com/maps/dir/?api=1&destination=${position.lat},${position.lng}`;
  return (
    <a className="button map-detail-action" href={url} target="_blank" rel="noreferrer">
      Directions{label ? ` to ${label}` : ""}
    </a>
  );
}

export function ResourceDetails({ item, onClose }) {
  if (!item) {
    return (
      <div className="map-details empty">
        <p>Select a marker or list row to see details.</p>
      </div>
    );
  }

  const kind = MARKER_KINDS[item.kind] || MARKER_KINDS.provider;

  if (item.kind === "donor") {
    return (
      <div className="map-details">
        <header>
          <span className="map-kind-chip" style={{ color: kind.color, background: kind.bg }}>
            {kind.label}
          </span>
          <button type="button" className="link" onClick={onClose}>
            Close
          </button>
        </header>
        <h3>Blood group {item.bloodGroup}</h3>
        <p>Distance {formatDistance(item.distanceMeters)}, reported by the server.</p>
        <p>Verification: {String(item.verificationStatus || "Not returned").replaceAll("_", " ")}</p>
        <p>Availability: {item.available ? "Available" : "Not available"}</p>
        <p className="map-hint">
          Exact donor location is withheld for privacy. Map pins for donors need a backend approximate
          location field.
        </p>
      </div>
    );
  }

  return (
    <div className="map-details">
      <header>
        <span className="map-kind-chip" style={{ color: kind.color, background: kind.bg }}>
          {kind.label}
        </span>
        <button type="button" className="link" onClick={onClose}>
          Close
        </button>
      </header>
      <h3>{item.name || "Resource"}</h3>
      {item.address ? <p>{item.address}</p> : null}
      {Number.isFinite(item.distanceMeters) ? (
        <p>Distance {formatDistance(item.distanceMeters)}</p>
      ) : null}
      {item.verificationStatus ? (
        <p>Verification: {String(item.verificationStatus).replaceAll("_", " ")}</p>
      ) : null}

      {item.kind === "hospital" && item.icu && (
        <ul className="map-availability">
          <li>
            ICU {item.icu.availableBeds}/{item.icu.totalBeds}
          </li>
          <li>
            Ward {item.generalWard.availableBeds}/{item.generalWard.totalBeds}
          </li>
          <li>
            Oxygen {item.oxygen.cylinders} cyl · {item.oxygen.liters} L
          </li>
        </ul>
      )}

      {item.resources?.length > 0 && (
        <ul className="map-availability">
          {item.resources.map((resource) => (
            <li key={resource.id}>
              {resource.type}
              {resource.bloodGroup ? ` ${resource.bloodGroup}` : ""}
              {resource.availableUnits != null ? ` · ${resource.availableUnits} units` : ""}
              {resource.availableBeds != null ? ` · ${resource.availableBeds} beds` : ""}
              {resource.availableQuantity != null
                ? ` · ${resource.availableQuantity} ${resource.unit || ""}`
                : ""}
            </li>
          ))}
        </ul>
      )}

      {item.updatedAt ? (
        <p className="map-hint">Last availability update: {new Date(item.updatedAt).toLocaleString()}</p>
      ) : null}

      <DirectionsLink position={item.position} label={item.name} />
    </div>
  );
}
