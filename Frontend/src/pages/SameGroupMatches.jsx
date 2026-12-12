import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { requestsApi } from "../services/api/requests.api";
import { errorMessage } from "../services/api/client";

const SEARCH_RADII = [1000, 5000, 10000, 25000, 50000];

function formatDistance(meters) {
  const value = Number(meters);
  if (!Number.isFinite(value)) return "Distance not returned";
  if (value < 1000) return `${Math.round(value)} m`;
  return `${(value / 1000).toFixed(1)} km`;
}

export function SameGroupMatches({ requestId, bloodGroup }) {
  const [radiusMeters, setRadiusMeters] = useState(10000);
  const matches = useQuery({
    queryKey: ["matches", requestId, radiusMeters],
    queryFn: () => requestsApi.matches(requestId, radiusMeters),
  });
  const donors = matches.data?.data?.donors || [];

  return (
    <section className="panel">
      <h2>Same-Group Matches</h2>
      <p>
        Registered donors with blood group {bloodGroup}, nearest to this request. Exact group match
        only. This is not a clinical compatibility or medical eligibility check.
      </p>
      <div className="form">
        <label>
          Search radius
          <select value={radiusMeters} onChange={(event) => setRadiusMeters(Number(event.target.value))}>
            {SEARCH_RADII.map((radius) => (
              <option key={radius} value={radius}>
                {radius / 1000} km
              </option>
            ))}
          </select>
        </label>
      </div>
      {matches.isLoading ? (
        <div className="state">Loading same-group matches…</div>
      ) : matches.isError ? (
        <div className="state error">{errorMessage(matches.error)}</div>
      ) : donors.length === 0 ? (
        <div className="state">No available donors with blood group {bloodGroup} were found in this radius.</div>
      ) : (
        <div className="record-grid">
          {donors.map((donor) => (
            <article className="record-card" key={donor.id}>
              <header>
                <b>Blood group {donor.bloodGroup}</b>
                <span className={`status ${donor.available ? "available" : "unknown"}`}>
                  {donor.available ? "Available" : "Not available"}
                </span>
              </header>
              <p>Distance {formatDistance(donor.distanceMeters)}, reported by the server.</p>
              <p>Verification: {String(donor.verificationStatus || "Not returned").replaceAll("_", " ")}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
