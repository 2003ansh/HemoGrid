import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { NavLink } from "react-router-dom";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { hospitalsApi } from "../services/api/hospitals.api";
import { requestsApi } from "../services/api/requests.api";
import { Status } from "../components/Status";

function requestTime(ticket) {
  const value = ticket.createdAt || ticket.requestedAt || ticket.updatedAt;
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function rejectionReason(ticket) {
  return ticket.rejectionReason || ticket.rejectReason || ticket.declineReason;
}

function RecordCard({ title, detail, status, timestamp, rejection, children }) {
  return (
    <article className="record-card">
      <header>
        <div className="record-card-heading">
          <b>{title}</b>
          {timestamp && <small className="record-card-time">{timestamp}</small>}
        </div>
        <Status value={status} />
      </header>
      <p>{detail}</p>
      {status === "REJECTED" && rejection && <p className="rejection-reason">Reason: {rejection}</p>}
      {children}
    </article>
  );
}

function RecordTabs({ tabs }) {
  const [active, setActive] = useState(tabs[0].id);
  const current = tabs.find((tab) => tab.id === active) || tabs[0];
  return (
    <section className="panel">
      <div className="record-tabs" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === current.id}
            className={tab.id === current.id ? "record-tab active" : "record-tab"}
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
            <span>{tab.items.length}</span>
          </button>
        ))}
      </div>
      <p>{current.description}</p>
      {current.items.length === 0 ? (
        <div className="state">No requests in this tab.</div>
      ) : (
        <div className="record-grid">{current.items.map(current.render)}</div>
      )}
    </section>
  );
}

export function RequestRecords({ mode, hospitalTickets = [], bloodRequests = [], resources = [] }) {
  const client = useQueryClient();
  const refresh = () => {
    client.invalidateQueries({ queryKey: ["hospital-requests"] });
    client.invalidateQueries({ queryKey: ["hospital-incoming"] });
    client.invalidateQueries({ queryKey: ["requests"] });
    client.invalidateQueries({ queryKey: ["open-requests"] });
    client.invalidateQueries({ queryKey: ["my-facility"] });
    client.invalidateQueries({ queryKey: ["hospital-availability"] });
  };
  const decide = useMutation({
    mutationFn: ({ id, decision }) => hospitalsApi.decide(id, { decision }),
    onSuccess: () => {
      refresh();
      toast.success("Request updated.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const cancel = useMutation({
    mutationFn: hospitalsApi.cancel,
    onSuccess: () => {
      refresh();
      toast.success("Request cancelled.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const respond = useMutation({
    mutationFn: ({ id, body }) => requestsApi.respond(id, body),
    onSuccess: () => {
      refresh();
      toast.success("Blood request updated.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const beds = hospitalTickets.filter(
    (ticket) => ticket.resourceType === "ICU" || ticket.resourceType === "GENERAL_WARD",
  );
  const oxygen = hospitalTickets.filter((ticket) => ticket.resourceType === "OXYGEN");
  const blood = bloodRequests.filter((request) => !request.category || request.category === "BLOOD");
  const hospitalActs = mode === "provider";

  return (
    <RecordTabs
      tabs={[
        {
          id: "beds",
          label: "Beds",
          // description: hospitalActs
          //   ? "Requests sent to this hospital. Accept holds a bed. Completed frees that bed and adds it back to the available beds."
          //   : "ICU and general ward beds you requested from a hospital.",
          items: beds,
          render: (ticket) => (
          <RecordCard
            key={ticket.id}
            title={hospitalActs ? ticket.requesterName || "Patient" : ticket.hospitalName || "Hospital"}
            status={ticket.status}
            timestamp={requestTime(ticket)}
            rejection={rejectionReason(ticket)}
            detail={`${ticket.resourceType === "ICU" ? "ICU bed" : "General ward bed"} · ${ticket.quantity} ${ticket.unit}${ticket.urgency ? ` · ${ticket.urgency} urgency` : ""}${ticket.note ? ` · ${ticket.note}` : ""}`}
          >
            {hospitalActs && ticket.status === "PENDING" && (
              <div className="card-actions">
                <button type="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: ticket.id, decision: "ACCEPT" })}>
                  Accept
                </button>
                <button type="button" className="danger" disabled={decide.isPending} onClick={() => decide.mutate({ id: ticket.id, decision: "REJECT" })}>
                  Decline
                </button>
              </div>
            )}
            {hospitalActs && ticket.status === "ACCEPTED" && (
              <button type="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: ticket.id, decision: "COMPLETE" })}>
                Completed
              </button>
            )}
            {!hospitalActs && ticket.status === "PENDING" && (
              <button type="button" className="danger" disabled={cancel.isPending} onClick={() => cancel.mutate(ticket.id)}>
                Cancel
              </button>
            )}
          </RecordCard>
        ),
        },
        {
          id: "oxygen",
          label: "Oxygen",
          // description: hospitalActs
          //   ? "Oxygen requests sent to this hospital. Accept reduces the published oxygen count."
          //   : "Oxygen you requested from a hospital.",
          items: oxygen,
          render: (ticket) => (
          <RecordCard
            key={ticket.id}
            title={hospitalActs ? ticket.requesterName || "Patient" : ticket.hospitalName || "Hospital"}
            status={ticket.status}
            timestamp={requestTime(ticket)}
            rejection={rejectionReason(ticket)}
            detail={`Oxygen · ${ticket.quantity} ${ticket.unit}${ticket.urgency ? ` · ${ticket.urgency} urgency` : ""}${ticket.note ? ` · ${ticket.note}` : ""}`}
          >
            {hospitalActs && ticket.status === "PENDING" && (
              <div className="card-actions">
                <button type="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: ticket.id, decision: "ACCEPT" })}>
                  Accept
                </button>
                <button type="button" className="danger" disabled={decide.isPending} onClick={() => decide.mutate({ id: ticket.id, decision: "REJECT" })}>
                  Decline
                </button>
              </div>
            )}
            {hospitalActs && ticket.status === "ACCEPTED" && (
              <button type="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: ticket.id, decision: "COMPLETE" })}>
                Completed
              </button>
            )}
            {!hospitalActs && ticket.status === "PENDING" && (
              <button type="button" className="danger" disabled={cancel.isPending} onClick={() => cancel.mutate(ticket.id)}>
                Cancel
              </button>
            )}
          </RecordCard>
        ),
        },
        {
          id: "blood",
          label: "Blood",
          // description: hospitalActs
          //   ? "Open blood requests near this provider. Choose a blood resource, then accept or decline."
          //   : "Blood requests you created. Open a card to see its current status.",
          items: blood,
          render: (request) => (
          <RecordCard
            key={request.id}
            title={request.bloodGroup ? `Blood group ${request.bloodGroup}` : "Blood request"}
            status={request.status}
            timestamp={requestTime(request)}
            rejection={rejectionReason(request)}
            detail={`${request.quantity || "—"} ${request.unit || "UNIT"} · ${request.urgency || "Request"}${request.address ? ` · ${request.address}` : ""}`}
          >
            {!hospitalActs && (
              <NavLink className="button" to={`/requests/${request.id}`}>
                View status
              </NavLink>
            )}
            {hospitalActs && (
              <form
                className="card-actions"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const decision = form.get("decision");
                  const body = { decision, resourceId: form.get("resourceId") };
                  if (decision === "ACCEPT") body.quantity = Number(form.get("quantity"));
                  respond.mutate({ id: request.id, body });
                }}
              >
                <select name="resourceId" required defaultValue="">
                  <option value="" disabled>
                    Blood resource
                  </option>
                  {resources
                    .filter((resource) => resource.type === "BLOOD")
                    .map((resource) => (
                      <option key={resource.id} value={resource.id}>
                        {resource.bloodGroup} · {resource.availableUnits} units
                      </option>
                    ))}
                </select>
                <input name="quantity" type="number" min="1" placeholder="Quantity" />
                <select name="decision" defaultValue="ACCEPT">
                  <option value="ACCEPT">Accept</option>
                  <option value="DECLINE">Decline</option>
                </select>
                <button type="submit" disabled={respond.isPending}>
                  Update
                </button>
              </form>
            )}
          </RecordCard>
        ),
        },
      ]}
    />
  );
}
