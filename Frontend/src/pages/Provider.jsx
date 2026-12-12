import React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { profileApi } from "../services/api/profile.api";
import { requestsApi } from "../services/api/requests.api";
import { useAuthStore } from "../store/authStore";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { Status } from "../components/Status";
import { Collapsible } from "../components/Collapsible";
import { LocationFields } from "../components/LocationFields";
import { Inventory } from "../components/Inventory";
import { ProviderInbox } from "../components/ProviderInbox";
import { ProviderRequestRecords } from "../components/ProviderRequestRecords";
import { HospitalDesk } from "./Hospitals";
import { coordsFrom, fillMyLocation, list, roleOf, unwrap } from "../utils/helpers";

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
      toast.success("Provider profile saved.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const data = unwrap(q.data) || {};
  const open = useQuery({
    queryKey: ["open-requests"],
    queryFn: () => requestsApi.open(),
    enabled: data.verificationStatus === "VERIFIED",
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

  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">PROVIDER CENTER</p>
          <h1>Provider profile</h1>
        </div>
        {data.verificationStatus && <Status value={data.verificationStatus} />}
      </div>
      <Collapsible
        title="Organization profile"
        description="Register this account as a hospital, blood bank, or oxygen supplier. Patients and matching use the name, address, and map location saved here."
        defaultOpen={missing}
      >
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
          <button disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save provider profile"}</button>
        </form>
      </Collapsible>
      {data.id && (
        <Collapsible
          title="Resource inventory"
          description="Record blood units, ICU beds, or oxygen stock held by this organization. These records are separate from the hospital availability counts patients browse."
        >
          <Inventory provider={data} onChange={() => q.refetch()} />
        </Collapsible>
      )}
      {data.category === "HOSPITAL" && <HospitalDesk collapsible />}
      {data.id && (
        <Collapsible
          title="Request records"
          description="Cards for requests this organization can update. Beds, oxygen, and blood are separate."
          defaultOpen
        >
          <ProviderRequestRecords provider={data} />
        </Collapsible>
      )}
      <Collapsible
        title="Open request inbox"
        description="Nearby open blood requests this verified provider can accept or decline. Hospital bed and oxygen tickets are handled on Hospital desk, not here."
      >
        {data.verificationStatus !== "VERIFIED" ? (
          <div className="state">Open requests are available after the provider profile is verified.</div>
        ) : open.isLoading ? (
          <Loading />
        ) : open.error ? (
          <ErrorState error={open.error} />
        ) : (
          <ProviderInbox items={list(open.data)} resources={data.resources || []} />
        )}
      </Collapsible>
    </Shell>
  );
}
