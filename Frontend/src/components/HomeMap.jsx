import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, UsersRound } from "lucide-react";
import { GoogleMapView } from "./maps/GoogleMapView";
import { hospitalsApi } from "../services/api/hospitals.api";
import { requestsApi } from "../services/api/requests.api";
import { getMapsApiKey } from "../services/maps/loader";
import { useMapLocation } from "../hooks/useMapLocation";
import { toLatLng } from "../utils/geo";
import { list, unwrap } from "../utils/helpers";

function openBloodRequest(request) {
  return request.category === "BLOOD" && request.bloodGroup &&
    ["PENDING", "MATCHING", "PARTIALLY_FULFILLED"].includes(request.status);
}

/** A focused map preview for the patient dashboard. Full filters live on /map. */
export function HomeMap() {
  const [resource, setResource] = useState("nearby");
  const location = useMapLocation();
  const hospitals = useQuery({ queryKey: ["hospital-availability"], queryFn: hospitalsApi.availability });
  const requests = useQuery({ queryKey: ["requests"], queryFn: () => requestsApi.list() });
  const activeRequest = useMemo(
    () => list(requests.data).find(openBloodRequest),
    [requests.data],
  );
  const matches = useQuery({
    queryKey: ["matches", activeRequest?.id || activeRequest?._id, 10000],
    queryFn: () => requestsApi.matches(activeRequest.id || activeRequest._id, 10000),
    enabled: resource !== "hospitals" && Boolean(activeRequest),
  });
  const donorCount = unwrap(matches.data)?.donors?.length || 0;

  const markers = useMemo(() => {
    const hospitalMarkers = resource === "donors" ? [] : list(hospitals.data).flatMap((hospital) => {
      const position = toLatLng(hospital.location);
      return position ? [{
        id: `hospital:${hospital.providerId || hospital.id}`,
        position,
        kind: "hospital",
        title: hospital.name || "Hospital",
      }] : [];
    });
    // The API deliberately keeps individual donor coordinates private. A single yellow
    // pin signals compatible donor availability in the searched area, not a donor's address.
    const donorMarker = resource !== "hospitals" && donorCount > 0 ? [{
      id: "donor-matches-nearby",
      position: location.center,
      kind: "donor",
      title: `${donorCount} compatible donor${donorCount === 1 ? "" : "s"} nearby`,
    }] : [];
    return [...hospitalMarkers, ...donorMarker];
  }, [donorCount, hospitals.data, location.center, resource]);

  const mapAvailable = Boolean(getMapsApiKey());
  const donorMessage = activeRequest
    ? `${donorCount} compatible donor${donorCount === 1 ? "" : "s"} matched for ${activeRequest.bloodGroup}.`
    : "Create an active blood request to see compatible donor matches.";
  const message = resource === "donors"
    ? activeRequest
      ? donorMessage
      : donorMessage
    : resource === "nearby"
      ? `${markers.length} nearby hospital${markers.length === 1 ? "" : "s"} shown. ${donorMessage}`
      : `${markers.length} nearby hospital${markers.length === 1 ? "" : "s"} shown around you.`;

  return (
    <section className="home-map" aria-labelledby="home-map-heading">
      <div className="home-map-topbar">
        <div>
          <p className="eyebrow">NEARBY CARE</p>
          <h2 id="home-map-heading">Nearby hospitals &amp; donors</h2>
        </div>
        <label className="home-map-select">
          <span className="sr-only">Show on map</span>
          <select value={resource} onChange={(event) => setResource(event.target.value)}>
            <option value="nearby">Hospitals &amp; donors</option>
            <option value="hospitals">Hospitals</option>
            <option value="donors">Donors</option>
          </select>
        </label>
      </div>

      <div className={`home-map-canvas${resource === "donors" ? " donors" : ""}`}>
        {mapAvailable ? (
          <GoogleMapView center={location.center} markers={markers} zoom={12} dark />
        ) : (
          <div className="home-map-placeholder" aria-hidden="true"><MapPin size={28} /></div>
        )}
        <div className="home-map-overlay">
          <span className="home-map-icon">{resource === "hospitals" ? <MapPin size={18} /> : <UsersRound size={18} />}</span>
          <div>
            <b>{resource === "donors" ? "Compatible donors" : resource === "hospitals" ? "Nearby hospitals" : "Nearby care"}</b>
            <p>{message}</p>
          </div>
        </div>
        {!mapAvailable && <p className="home-map-key-note">Map preview will appear when Google Maps is configured.</p>}
      </div>
    </section>
  );
}
