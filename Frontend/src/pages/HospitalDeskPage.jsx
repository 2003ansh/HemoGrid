import React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { profileApi } from "../services/api/profile.api";
import { useAuthStore } from "../store/authStore";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { LocationFields } from "../components/LocationFields";
import { HospitalDesk } from "./Hospitals";
import { coordsFrom, fillMyLocation, roleOf, unwrap } from "../utils/helpers";

export function HospitalDeskPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const formRef = React.useRef(null);
  const q = useQuery({
    queryKey: ["provider"],
    queryFn: profileApi.provider,
    retry: false,
  });
  const missing = q.error?.response?.status === 404;

  const registerHospital = useMutation({
    mutationFn: (form) =>
      profileApi.openProvider({
        category: "HOSPITAL",
        name: String(form.get("name") || "").trim(),
        address: String(form.get("address") || "").trim(),
        ...coordsFrom(form),
      }),
    onSuccess: () => {
      if (roleOf(user) === "USER") setUser({ ...user, role: "PROVIDER" });
      q.refetch();
      toast.success("Hospital profile saved. You can update beds and oxygen below.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (roleOf(user) === "DONOR") {
    return (
      <Shell>
        <div className="state">
          A donor account cannot register as a hospital. Sign in with a hospital account.
        </div>
      </Shell>
    );
  }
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

  const hospital = unwrap(q.data);
  if (!hospital?.id || missing) {
    return (
      <Shell>
        <div className="heading">
          <div>
            <p className="eyebrow">HOSPITAL DESK</p>
            <h1>Register your hospital</h1>
            <p>Save the hospital once. Then update ICU beds, general ward beds, and oxygen from this page.</p>
          </div>
        </div>
        <form
          ref={formRef}
          className="panel form"
          onSubmit={(event) => {
            event.preventDefault();
            registerHospital.mutate(new FormData(event.currentTarget));
          }}
        >
          <label>
            Hospital name
            <input name="name" required />
          </label>
          <label>
            Address
            <input name="address" required />
          </label>
          <LocationFields />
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
          <button disabled={registerHospital.isPending}>
            {registerHospital.isPending ? "Saving…" : "Save hospital"}
          </button>
        </form>
      </Shell>
    );
  }

  if (hospital.category !== "HOSPITAL") {
    return (
      <Shell>
        <div className="state">
          This account is registered as {hospital.category}. Bed and oxygen updates are for hospitals.
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">HOSPITAL DESK</p>
          <h1>{hospital.name}</h1>
          <p>Update the beds and oxygen patients see, and accept or reject requests for your hospital.</p>
        </div>
      </div>
      <HospitalDesk />
    </Shell>
  );
}
