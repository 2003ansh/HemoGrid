import React from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { hospitalsApi } from "../services/api/hospitals.api";
import { Shell } from "../components/Shell";
import { Status } from "../components/Status";
import { unwrap } from "../utils/helpers";

const itemsOf = (data) => unwrap(data)?.items || [];

export function HospitalsPage() {
  return (
    <Shell>
      <HospitalBrowser />
    </Shell>
  );
}

export function HospitalBrowser() {
  const [searchParams] = useSearchParams();
  const need = searchParams.get("need");
  const client = useQueryClient();
  const availability = useQuery({ queryKey: ["hospital-availability"], queryFn: hospitalsApi.availability });
  const [target, setTarget] = React.useState(null);
  const [search, setSearch] = React.useState("");
  const create = useMutation({
    mutationFn: hospitalsApi.create,
    onSuccess: () => {
      setTarget(null);
      client.invalidateQueries({ queryKey: ["hospital-requests"] });
      client.invalidateQueries({ queryKey: ["hospital-availability"] });
      toast.success("Request sent to the hospital.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const hospitals = itemsOf(availability.data);
  const query = search.trim().toLowerCase();
  const visibleHospitals = query
    ? hospitals.filter((hospital) => hospital.name?.toLowerCase().includes(query))
    : hospitals;
  return (
    <>
      <div className="heading">
        <div>
          <p className="eyebrow">HOSPITALS</p>
          <h1>Beds and oxygen</h1>
          <p>Hospitals publish ICU beds, general ward beds, and oxygen. Request a specific hospital. They accept or reject it.</p>
        </div>
      </div>
      <section className="panel">
        <div className="hospital-section-heading">
          <div>
            <h2>Available at hospitals</h2>
            <p>Choose a hospital first, then send a request to that hospital.</p>
          </div>
          {target && <span className="selected-hospital-label">Requesting from: {target.name}</span>}
        </div>
        <label className="hospital-search">
          Search hospital
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by hospital name"
          />
        </label>
        {availability.isLoading ? <p>Loading…</p> : availability.error ? <p>{errorMessage(availability.error)}</p> : hospitals.length === 0 ? <p>No hospital has published availability yet.</p> : visibleHospitals.length === 0 ? <p>No hospital matches “{search.trim()}”.</p> : (
          <div className="hospital-directory">
            {visibleHospitals.map((hospital) => (
              <article className={`hospital-card ${target?.providerId === hospital.providerId ? "selected" : ""}`} key={hospital.providerId}>
                <div className="hospital-card-title">
                  <div className="hospital-marker" aria-hidden="true">H</div>
                  <div>
                    <b>{hospital.name}</b>
                    <small>{hospital.address || "Address not provided"}</small>
                  </div>
                </div>
                <div className="availability-summary" aria-label={`Availability at ${hospital.name}`}>
                  <span><b>ICU</b> {hospital.icu.availableBeds}/{hospital.icu.totalBeds}</span>
                  <span><b>Ward</b> {hospital.generalWard.availableBeds}/{hospital.generalWard.totalBeds}</span>
                  <span><b>Oxygen</b> {hospital.oxygen.cylinders} cyl · {hospital.oxygen.liters} L</span>
                </div>
                <button type="button" onClick={() => setTarget(hospital)}>
                  {target?.providerId === hospital.providerId ? "Selected hospital" : "Request from this hospital"}
                </button>
              </article>
            ))}
          </div>
        )}
        {target && (
          <form
            key={target.providerId}
            className="form hospital-request-form"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const resourceType = form.get("resourceType");
              create.mutate({
                providerId: target.providerId,
                resourceType,
                quantity: Number(form.get("quantity")),
                unit: resourceType === "OXYGEN" ? form.get("unit") : "BED",
                note: String(form.get("note") || "").trim(),
              });
            }}
          >
            <div className="request-target">
              <span>Sending request to</span>
              <strong>{target.name}</strong>
              <small>{target.address || "Address not provided"}</small>
              <div>
                ICU: {target.icu.availableBeds}/{target.icu.totalBeds} · Ward: {target.generalWard.availableBeds}/{target.generalWard.totalBeds} · Oxygen: {target.oxygen.cylinders} cylinders, {target.oxygen.liters} liters
              </div>
            </div>
            <h3>What do you need?</h3>
            <label>
              Resource
              <select name="resourceType" defaultValue={need === "oxygen" ? "OXYGEN" : "ICU"}>
                <option value="ICU">ICU bed</option>
                <option value="GENERAL_WARD">General ward bed</option>
                <option value="OXYGEN">Oxygen</option>
              </select>
            </label>
            <label>
              Quantity
              <input name="quantity" type="number" min="1" required defaultValue="1" />
            </label>
            <label>
              Oxygen unit
              <select name="unit" defaultValue="CYLINDER">
                <option value="CYLINDER">Cylinder</option>
                <option value="LITER">Liter</option>
              </select>
            </label>
            <label>
              Note
              <input name="note" maxLength={500} placeholder="Optional note for the hospital" />
            </label>
            <button disabled={create.isPending} type="submit">{create.isPending ? "Sending…" : "Send request"}</button>
            <button type="button" className="link" onClick={() => setTarget(null)}>Close</button>
          </form>
        )}
      </section>
    </>
  );
}

function DeskBlock({ title, description, collapsible, children }) {
  if (!collapsible) {
    return (
      <section className="panel">
        <h2>{title}</h2>
        <p>{description}</p>
        {children}
      </section>
    );
  }
  return (
    <details className="panel collapsible">
      <summary>
        <span>
          <b>{title}</b>
          <small>{description}</small>
        </span>
      </summary>
      <div className="collapse-body">{children}</div>
    </details>
  );
}

export function HospitalDesk({ collapsible = false }) {
  const client = useQueryClient();
  const current = useQuery({ queryKey: ["my-facility"], queryFn: hospitalsApi.mine, retry: false });
  const incoming = useQuery({ queryKey: ["hospital-incoming"], queryFn: hospitalsApi.incoming });
  const facility = unwrap(current.data);
  const publish = useMutation({
    mutationFn: hospitalsApi.publish,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["my-facility"] });
      client.invalidateQueries({ queryKey: ["hospital-availability"] });
      toast.success("Availability published.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const decide = useMutation({
    mutationFn: ({ id, decision }) => hospitalsApi.decide(id, { decision }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["hospital-incoming"] });
      client.invalidateQueries({ queryKey: ["my-facility"] });
      client.invalidateQueries({ queryKey: ["hospital-availability"] });
      toast.success("Decision saved.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const missing = current.error?.response?.status === 404;
  return (
    <>
      <DeskBlock
        collapsible={collapsible}
        title="Hospital availability"
        description="Update the ICU beds, general ward beds, and oxygen counts patients see for this hospital. Saving replaces the previous counts."
      >
        <form
          key={facility?.updatedAt || "new"}
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            publish.mutate({
              icuAvailable: Number(form.get("icuAvailable")),
              icuTotal: Number(form.get("icuTotal")),
              wardAvailable: Number(form.get("wardAvailable")),
              wardTotal: Number(form.get("wardTotal")),
              oxygenCylinders: Number(form.get("oxygenCylinders")),
              oxygenLiters: Number(form.get("oxygenLiters")),
            });
          }}
        >
          <div className="grid2">
            <label>ICU available<input name="icuAvailable" type="number" min="0" required defaultValue={facility?.icu.availableBeds ?? 0} /></label>
            <label>ICU total<input name="icuTotal" type="number" min="0" required defaultValue={facility?.icu.totalBeds ?? 0} /></label>
            <label>General ward available<input name="wardAvailable" type="number" min="0" required defaultValue={facility?.generalWard.availableBeds ?? 0} /></label>
            <label>General ward total<input name="wardTotal" type="number" min="0" required defaultValue={facility?.generalWard.totalBeds ?? 0} /></label>
            <label>Oxygen cylinders<input name="oxygenCylinders" type="number" min="0" required defaultValue={facility?.oxygen.cylinders ?? 0} /></label>
            <label>Oxygen liters<input name="oxygenLiters" type="number" min="0" required defaultValue={facility?.oxygen.liters ?? 0} /></label>
          </div>
          {current.isLoading ? <p>Loading current counts…</p> : current.error && !missing ? <p>{errorMessage(current.error)}</p> : null}
          <button disabled={publish.isPending} type="submit">{publish.isPending ? "Saving…" : "Update beds and oxygen"}</button>
        </form>
      </DeskBlock>
      <DeskBlock
        collapsible={collapsible}
        title="Requests for your hospital"
        description="Patients who asked this hospital for an ICU bed, a general ward bed, or oxygen. Accept reduces the published count. Reject leaves it unchanged."
      >
        {incoming.isLoading ? <p>Loading…</p> : incoming.error ? <p>{errorMessage(incoming.error)}</p> : itemsOf(incoming.data).length === 0 ? <p>No requests yet.</p> : (
          <div className="request-list">
            {itemsOf(incoming.data).map((ticket) => (
              <div className="request-row" key={ticket.id}>
                <div>
                  <b>{ticket.requesterName || "Patient"}</b>
                  <small>{ticket.resourceType.replaceAll("_", " ")} · {ticket.quantity} {ticket.unit}{ticket.note ? ` · ${ticket.note}` : ""}</small>
                </div>
                <Status value={ticket.status} />
                {ticket.status === "PENDING" && (
                  <>
                    <button type="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: ticket.id, decision: "ACCEPT" })}>Accept</button>
                    <button type="button" className="danger" disabled={decide.isPending} onClick={() => decide.mutate({ id: ticket.id, decision: "REJECT" })}>Reject</button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </DeskBlock>
    </>
  );
}
