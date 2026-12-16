import { useMutation } from "@tanstack/react-query";
import { BedDouble, Droplets, Wind } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { profileApi } from "../services/api/profile.api";
import { BLOOD_GROUPS } from "../utils/helpers";

function resourceLabel(resource) {
  if (resource.type === "BLOOD") return `Blood · ${resource.bloodGroup || "—"}`;
  if (resource.type === "OXYGEN") return `Oxygen · ${resource.unit || resource.supplyType || "—"}`;
  return "ICU beds";
}

function resourceMeta(resource) {
  if (resource.type === "BLOOD") return `${resource.availableUnits ?? 0} units`;
  if (resource.type === "OXYGEN") {
    return `${resource.availableQuantity ?? 0} ${String(resource.unit || "").toLowerCase() || "qty"}`;
  }
  return `${resource.availableBeds ?? 0} / ${resource.totalBeds ?? 0} beds`;
}

export function Inventory({ provider, onChange }) {
  const category = provider.category;
  const canBlood = category === "HOSPITAL" || category === "BLOOD_BANK";
  const canOxygen = category === "OXYGEN_SUPPLIER";

  const bloodItems = (provider.resources || []).filter((item) => item.type === "BLOOD");
  const oxygenItems = (provider.resources || []).filter((item) => item.type === "OXYGEN");
  const visibleItems = [...(canBlood ? bloodItems : []), ...(canOxygen ? oxygenItems : [])];

  const add = useMutation({
    mutationFn: async ({ kind, body }) => {
      if (kind === "blood") return profileApi.addBlood(body);
      if (kind === "oxygen") return profileApi.addOxygen(body);
      return profileApi.addIcu(body);
    },
    onSuccess: () => {
      onChange();
      toast.success("Inventory updated.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const update = useMutation({
    mutationFn: async ({ kind, id, body }) => {
      if (kind === "blood") return profileApi.updateBlood(id, body);
      if (kind === "oxygen") return profileApi.updateOxygen(id, body);
      return profileApi.updateIcu(id, body);
    },
    onSuccess: () => {
      onChange();
      toast.success("Inventory updated.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="stock-inventory">
      {visibleItems.length > 0 ? (
        <div className="stock-list">
          {visibleItems.map((resource) => (
            <form
              className="stock-card"
              key={resource.id}
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const kind = resource.type.toLowerCase();
                const body =
                  resource.type === "BLOOD"
                    ? { availableUnits: Number(form.get("availableUnits")) }
                    : resource.type === "OXYGEN"
                      ? { availableQuantity: Number(form.get("availableQuantity")) }
                      : {
                          availableBeds: Number(form.get("availableBeds")),
                          totalBeds: Number(form.get("totalBeds")),
                        };
                update.mutate({ kind, id: resource.id, body });
              }}
            >
              <div className="stock-card-head">
                <span className={`stock-icon ${resource.type.toLowerCase()}`}>
                  {resource.type === "BLOOD" ? <Droplets size={16} /> : resource.type === "OXYGEN" ? <Wind size={16} /> : <BedDouble size={16} />}
                </span>
                <div>
                  <b>{resourceLabel(resource)}</b>
                  <small>{resourceMeta(resource)}</small>
                </div>
              </div>
              <div className="stock-card-fields">
                {resource.type === "BLOOD" && (
                  <label>
                    Available units
                    <input name="availableUnits" type="number" min="0" defaultValue={resource.availableUnits} required />
                  </label>
                )}
                {resource.type === "OXYGEN" && (
                  <label>
                    Available quantity
                    <input
                      name="availableQuantity"
                      type="number"
                      min="0"
                      step="any"
                      defaultValue={resource.availableQuantity}
                      required
                    />
                  </label>
                )}
                {resource.type === "ICU" && (
                  <>
                    <label>
                      Available beds
                      <input name="availableBeds" type="number" min="0" defaultValue={resource.availableBeds} required />
                    </label>
                    <label>
                      Total beds
                      <input name="totalBeds" type="number" min="0" defaultValue={resource.totalBeds} required />
                    </label>
                  </>
                )}
              </div>
              <button type="submit" disabled={update.isPending}>
                {update.isPending ? "Saving…" : "Update"}
              </button>
            </form>
          ))}
        </div>
      ) : (
        <div className="state stock-empty">
          {canBlood ? "No blood stock yet. Add a blood group below." : null}
          {canOxygen ? "No oxygen stock yet. Add a supply below." : null}
          {!canBlood && !canOxygen ? "No matching inventory for this organization type." : null}
        </div>
      )}

      {canBlood && (
        <form
          className="stock-add-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            add.mutate({
              kind: "blood",
              body: { bloodGroup: form.get("bloodGroup"), availableUnits: Number(form.get("availableUnits")) },
            });
            e.currentTarget.reset();
          }}
        >
          <h3>Add blood units</h3>
          <div className="stock-add-grid">
            <label>
              Blood group
              <select name="bloodGroup" required defaultValue="">
                <option value="" disabled>
                  Select group
                </option>
                {BLOOD_GROUPS.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Available units
              <input name="availableUnits" type="number" min="0" required placeholder="0" />
            </label>
          </div>
          <button type="submit" disabled={add.isPending}>
            {add.isPending ? "Adding…" : "Add blood"}
          </button>
        </form>
      )}

      {canOxygen && (
        <form
          className="stock-add-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            add.mutate({
              kind: "oxygen",
              body: {
                supplyType: String(form.get("supplyType")).trim(),
                unit: form.get("unit"),
                availableQuantity: Number(form.get("availableQuantity")),
              },
            });
            e.currentTarget.reset();
          }}
        >
          <h3>Add oxygen</h3>
          <div className="stock-add-grid">
            <label>
              Supply type
              <input name="supplyType" required placeholder="e.g. Medical oxygen" />
            </label>
            <label>
              Unit
              <select name="unit" defaultValue="CYLINDER">
                <option value="CYLINDER">Cylinder</option>
                <option value="LITER">Liter</option>
              </select>
            </label>
            <label>
              Available quantity
              <input name="availableQuantity" type="number" min="0" step="any" required placeholder="0" />
            </label>
          </div>
          <button type="submit" disabled={add.isPending}>
            {add.isPending ? "Adding…" : "Add oxygen"}
          </button>
        </form>
      )}
    </div>
  );
}
