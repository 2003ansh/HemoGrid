import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BedDouble, Building2, Download, FileText, Wind } from "lucide-react";
import { requestsApi } from "../services/api/requests.api";
import { hospitalsApi } from "../services/api/hospitals.api";
import { profileApi } from "../services/api/profile.api";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { RequestList } from "../components/RequestList";
import { RequestRecords } from "./RequestRecords";
import { HomeMap } from "../components/HomeMap";
import { useAuthStore } from "../store/authStore";
import { list, resourceIcons, roleOf, unwrap } from "../utils/helpers";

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
  const user = useAuthStore((state) => state.user);
  const role = roleOf(user);

  if (role === "PROVIDER") return <ProviderDashboard user={user} />;
  // Donors use the same public-facing dashboard as users and need the nearby-care map too.
  return <UserDashboard showMap={role === "USER" || role === "DONOR"} />;
}

function UserDashboard({ showMap }) {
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
        {showMap && <HomeMap />}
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

function csvCell(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadReport(items, hospitalName) {
  const fields = ["Request ID", "Requester", "Resource", "Quantity", "Unit", "Status", "Note"];
  const rows = items.map((ticket) => [
    ticket.id,
    ticket.requesterName || "Patient",
    ticket.resourceType || ticket.category,
    ticket.quantity,
    ticket.unit,
    ticket.status,
    ticket.note,
  ]);
  const csv = [fields, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const file = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(hospitalName || "hospital").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-received-requests.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function ProviderDashboard({ user }) {
  const provider = useQuery({
    queryKey: ["provider"],
    queryFn: profileApi.provider,
    retry: false,
  });
  const hospital = unwrap(provider.data);
  const incoming = useQuery({
    queryKey: ["hospital-incoming"],
    queryFn: hospitalsApi.incoming,
    enabled: hospital?.category === "HOSPITAL",
    retry: false,
  });
  const facilityQuery = useQuery({
    queryKey: ["my-facility"],
    queryFn: hospitalsApi.mine,
    enabled: hospital?.category === "HOSPITAL",
    retry: false,
  });

  if (provider.isLoading) {
    return <Shell><Loading /></Shell>;
  }

  if (provider.error && provider.error.response?.status !== 404) {
    return <Shell><ErrorState error={provider.error} /></Shell>;
  }

  if (hospital?.category !== "HOSPITAL") {
    return (
      <Shell>
        <div className="dashboard-page">
          <div className="heading dashboard-hero">
            <div>
              <p className="eyebrow">WELCOME</p>
              <h1>Welcome, {user?.name || "provider"}</h1>
              <p>Finish setting up your hospital profile to manage availability and received requests here.</p>
            </div>
          </div>
          <NavLink className="button" to="/hospital-desk">Set up hospital desk</NavLink>
        </div>
      </Shell>
    );
  }

  const received = list(incoming.data);
  const pending = received.filter((ticket) => ticket.status === "PENDING").length;
  const accepted = received.filter((ticket) => ticket.status === "ACCEPTED").length;
  const facility = unwrap(facilityQuery.data);

  return (
    <Shell>
      <div className="dashboard-page hospital-dashboard">
        <div className="heading dashboard-hero hospital-dashboard-hero">
          <div>
            <p className="eyebrow">HOSPITAL COMMAND CENTER</p>
            <h1>Welcome back, {hospital.name || user?.name || "hospital team"}</h1>
            <p>Here’s what needs your attention today.</p>
          </div>
          <button className="hospital-report-button" type="button" onClick={() => downloadReport(received, hospital.name)} disabled={!received.length}>
            <Download size={16} /> Export report
          </button>
        </div>

        <section className="stats hospital-stats" aria-label="Received request summary">
          <article className="panel stat"><span>Received</span><b>{received.length}</b><small>All requests</small></article>
          <article className="panel stat"><span>Awaiting</span><b>{pending}</b><small>Need a response</small></article>
          <article className="panel stat"><span>Accepted</span><b>{accepted}</b><small>In progress</small></article>
        </section>

        <section className="hospital-inventory" aria-labelledby="inventory-heading">
          <div className="section-title-row">
            <div>
              <p className="eyebrow">LIVE INVENTORY</p>
              <h2 id="inventory-heading">Availability</h2>
            </div>
            <NavLink className="text-action" to="/hospital-desk">Manage</NavLink>
          </div>
          {facilityQuery.isLoading ? <Loading /> : facilityQuery.error ? <ErrorState error={facilityQuery.error} /> : (
            <div className="inventory-summary-grid">
              <article className="inventory-summary-card">
                <span className="inventory-icon"><BedDouble size={18} /></span>
                <div><small>ICU beds</small><b>{facility?.icu?.availableBeds ?? 0}<em> / {facility?.icu?.totalBeds ?? 0}</em></b></div>
              </article>
              <article className="inventory-summary-card">
                <span className="inventory-icon oxygen"><Wind size={18} /></span>
                <div><small>Oxygen</small><b>{facility?.oxygen?.cylinders ?? 0}<em> cylinders</em></b></div>
              </article>
            </div>
          )}
        </section>

        <section id="received" className="hospital-received-section">
          <div className="dashboard-panel-heading">
            <div>
              <p className="eyebrow">REQUEST INBOX</p>
              <h2>Requests received by your hospital</h2>
            </div>
            <FileText size={22} aria-hidden="true" />
          </div>
          {incoming.isLoading ? <Loading /> : incoming.error ? <ErrorState error={incoming.error} /> : (
            <RequestRecords mode="provider" hospitalTickets={received} resources={hospital.resources || []} />
          )}
        </section>
      </div>
    </Shell>
  );
}
