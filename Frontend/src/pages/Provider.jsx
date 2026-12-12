import React from "react";
import { NavLink } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Building2, ClipboardList, Package } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { profileApi } from "../services/api/profile.api";
import { useAuthStore } from "../store/authStore";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { Status } from "../components/Status";
import { LocationFields } from "../components/LocationFields";
import { Inventory } from "../components/Inventory";
import { coordsFrom, fillMyLocation, roleOf, unwrap } from "../utils/helpers";

const CATEGORY_LABEL = {
  HOSPITAL: "Hospital",
  BLOOD_BANK: "Blood bank",
  OXYGEN_SUPPLIER: "Oxygen supplier",
};

export function Provider() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const formRef = React.useRef(null);
  const q = useQuery({
    queryKey: ["provider"],
    queryFn: profileApi.provider,
    retry: false,
  });
  const missing = q.error?.response?.status === 404;

  const mutation = useMutation({
    mutationFn: async (form) => {
      const shared = {
        name: String(form.get("name") || "").trim(),
        address: String(form.get("address") || "").trim(),
        ...coordsFrom(form),
      };
      if (missing) {
        const created = await profileApi.openProvider({ ...shared, category: form.get("category") });
        if (roleOf(user) === "USER") setUser({ ...user, role: "PROVIDER" });
        return created;
      }
      return profileApi.updateProvider(shared);
    },
    onSuccess: () => {
      q.refetch();
      toast.success("Organization profile saved.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (q.isLoading) {
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  }
  if (q.error && !missing) {
    return (
      <Shell>
        <ErrorState error={q.error} />
      </Shell>
    );
  }

  const data = unwrap(q.data) || {};
  const isHospital = data.category === "HOSPITAL";

  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">ORGANIZATION</p>
          <h1>{missing ? "Register as a provider" : data.name || "Organization profile"}</h1>
          <p>
            {missing
              ? "Create the organization once."
              : "Edit organization details and stock inventory here."}
          </p>
        </div>
        {data.verificationStatus && <Status value={data.verificationStatus} />}
      </div>

      {!missing && (
        <section className="provider-shortcuts" aria-label="Related pages">
          {isHospital && (
            <NavLink className="provider-shortcut" to="/hospital-desk">
              <Building2 size={18} />
              <span>
                <b>Hospital desk</b>
                <small>Publish beds and oxygen</small>
              </span>
            </NavLink>
          )}
          <NavLink className="provider-shortcut" to="/requests">
            <ClipboardList size={18} />
            <span>
              <b>Requests</b>
              <small>{isHospital ? "Accept, decline, and complete incoming tickets" : "Respond to nearby blood requests"}</small>
            </span>
          </NavLink>
          {data.id && (
            <div className="provider-shortcut static">
              <Package size={18} />
              <span>
                <b>{CATEGORY_LABEL[data.category] || "Provider"}</b>
                <small>{data.address || "Address not set"}</small>
              </span>
            </div>
          )}
        </section>
      )}

      <section className="panel">
        <h2>{missing ? "Create organization" : "Organization details"}</h2>
        <p>
          {missing
            ? "Choose hospital, blood bank, or oxygen supplier. Patients and matching use this name and location."
            : "Update the public name, address, and map location for the organization."}
        </p>
        <form
          ref={formRef}
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(new FormData(e.currentTarget));
          }}
        >
          {missing && (
            <label>
              Category
              <select name="category" required defaultValue="HOSPITAL">
                <option value="HOSPITAL">Hospital</option>
                <option value="BLOOD_BANK">Blood bank</option>
                <option value="OXYGEN_SUPPLIER">Oxygen supplier</option>
              </select>
            </label>
          )}
          <label>
            Organization name
            <input name="name" defaultValue={data.name || ""} required />
          </label>
          <label>
            Address
            <input name="address" defaultValue={data.address || ""} required />
          </label>
          <LocationFields longitude={data.location?.longitude} latitude={data.location?.latitude} />
          <button
            type="button"
            className="link"
            onClick={() =>
              fillMyLocation(({ longitude, latitude }) => {
                formRef.current.longitude.value = longitude;
                formRef.current.latitude.value = latitude;
              })
            }
          >
            Use my location
          </button>
          <button disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : missing ? "Create organization" : "Save changes"}
          </button>
        </form>
      </section>

      {data.id && (
        <section className="panel">
          <h2>Stock inventory</h2>
          <p>
            Blood units, ICU beds, or oxygen stock used for matching. Hospital bed/oxygen counts patients browse are
            updated on Hospital desk.
          </p>
          <Inventory provider={data} onChange={() => q.refetch()} />
        </section>
      )}
    </Shell>
  );
}
