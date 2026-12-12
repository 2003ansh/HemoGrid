import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { profileApi } from "../services/api/profile.api";
import { BLOOD_GROUPS } from "../utils/helpers";

export function Inventory({ provider, onChange }) {
  const category = provider.category;
  const canBlood = category === "HOSPITAL" || category === "BLOOD_BANK";
  const canOxygen = category === "OXYGEN_SUPPLIER";
  const canIcu = category === "HOSPITAL";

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
    <>
      <div className="request-list">
        {(provider.resources || []).map((resource) => (
          <form
            className="request-row"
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
                    : { availableBeds: Number(form.get("availableBeds")), totalBeds: Number(form.get("totalBeds")) };
              update.mutate({ kind, id: resource.id, body });
            }}
          >
            <div>
              <b>
                {resource.type}
                {resource.bloodGroup ? ` · ${resource.bloodGroup}` : ""}
                {resource.unit ? ` · ${resource.unit}` : ""}
              </b>
            </div>
            {resource.type === "BLOOD" && (
              <input name="availableUnits" type="number" min="0" defaultValue={resource.availableUnits} required />
            )}
            {resource.type === "OXYGEN" && (
              <input
                name="availableQuantity"
                type="number"
                min="0"
                step="any"
                defaultValue={resource.availableQuantity}
                required
              />
            )}
            {resource.type === "ICU" && (
              <>
                <input name="availableBeds" type="number" min="0" defaultValue={resource.availableBeds} required />
                <input name="totalBeds" type="number" min="0" defaultValue={resource.totalBeds} required />
              </>
            )}
            <button type="submit">Update</button>
          </form>
        ))}
      </div>
      {canBlood && (
        <form
          className="form"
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
          <select name="bloodGroup" required>
            {BLOOD_GROUPS.map((group) => (
              <option key={group}>{group}</option>
            ))}
          </select>
          <input name="availableUnits" type="number" min="0" required placeholder="Available units" />
          <button type="submit">Add blood</button>
        </form>
      )}
      {canOxygen && (
        <form
          className="form"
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
          <input name="supplyType" required placeholder="Supply type" />
          <select name="unit" defaultValue="CYLINDER">
            <option value="CYLINDER">CYLINDER</option>
            <option value="LITER">LITER</option>
          </select>
          <input name="availableQuantity" type="number" min="0" step="any" required placeholder="Available quantity" />
          <button type="submit">Add oxygen</button>
        </form>
      )}
      {canIcu && (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            add.mutate({
              kind: "icu",
              body: { availableBeds: Number(form.get("availableBeds")), totalBeds: Number(form.get("totalBeds")) },
            });
            e.currentTarget.reset();
          }}
        >
          <h3>Add ICU beds</h3>
          <input name="availableBeds" type="number" min="0" required placeholder="Available beds" />
          <input name="totalBeds" type="number" min="0" required placeholder="Total beds" />
          <button type="submit">Add ICU</button>
        </form>
      )}
    </>
  );
}
