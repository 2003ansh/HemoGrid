import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, Wind } from "lucide-react";
import { requestsApi } from "../services/api/requests.api";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { RequestList } from "../components/RequestList";
import { list, resourceIcons } from "../utils/helpers";

function Quick({ type, label }) {
  const Icon = resourceIcons[type];
  return (
    <NavLink className="quick-card" to={`/requests/new?category=${type}`}>
      <Icon />
      <b>{label}</b>
      <span>Start a request →</span>
    </NavLink>
  );
}

export function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["requests"],
    queryFn: () => requestsApi.list(),
  });
  const items = list(data);

  return (
    <Shell>
      <div className="dashboard-page">
        <div className="heading dashboard-hero">
          <div>
            <p className="eyebrow">OVERVIEW</p>
            <h1>Emergency dashboard</h1>
            <p>Track active emergency requests and act quickly.</p>
          </div>
        </div>
        <section className="quick dashboard-quick-actions" aria-label="Quick actions">
          <Quick type="BLOOD" label="Find blood" />
          <NavLink className="quick-card" to="/hospitals?need=beds">
            <Building2 />
            <b>Hospital beds</b>
            <span>Request an ICU or ward bed</span>
          </NavLink>
          <NavLink className="quick-card" to="/hospitals?need=oxygen">
            <Wind />
            <b>Hospital oxygen</b>
            <span>Request oxygen from a hospital</span>
          </NavLink>
        </section>
        <section className="panel dashboard-requests-panel">
          <div className="dashboard-panel-heading">
            <div>
              <p className="eyebrow">REQUEST ACTIVITY</p>
              <h2>My emergency requests</h2>
            </div>
            {items.length > 0 && <span>{items.length} total</span>}
          </div>
          {isLoading ? (
            <Loading />
          ) : error ? (
            <ErrorState error={error} />
          ) : items.length ? (
            <RequestList items={items} />
          ) : (
            <div className="state">No emergency requests yet. Create one when you need help.</div>
          )}
        </section>
      </div>
    </Shell>
  );
}
