import { formatDistance } from "../../utils/geo";
import { MARKER_KINDS } from "./markerStyles";

export function ResourceList({ items, selectedId, onSelect }) {
  if (!items.length) {
    return <div className="state">No resources match the current filters in this area.</div>;
  }

  return (
    <div className="map-resource-list">
      {items.map((item) => {
        const kind = MARKER_KINDS[item.kind] || MARKER_KINDS.provider;
        return (
          <button
            type="button"
            key={item.id}
            className={`map-resource-row${selectedId === item.id ? " is-selected" : ""}`}
            onClick={() => onSelect(item.id)}
          >
            <span className="map-kind-chip" style={{ color: kind.color, background: kind.bg }}>
              {kind.short}
            </span>
            <span className="map-resource-copy">
              <b>{item.kind === "donor" ? `Donor · ${item.bloodGroup}` : item.name}</b>
              <small>
                {Number.isFinite(item.distanceMeters) ? formatDistance(item.distanceMeters) : "Distance unknown"}
                {item.address ? ` · ${item.address}` : ""}
              </small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
