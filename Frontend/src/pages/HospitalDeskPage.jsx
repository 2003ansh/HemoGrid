import React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BedDouble, Building2, Droplets, MapPin, Wind } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { profileApi } from "../services/api/profile.api";
import { useAuthStore } from "../store/authStore";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { LocationFields } from "../components/LocationFields";
import { Inventory } from "../components/Inventory";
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
      toast.success("Hospital profile saved. You can update beds, oxygen, and blood stock below.");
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
        <div className="hospital-desk-page">
        <div className="heading hospital-desk-hero">
          <div>
            <p className="eyebrow">HOSPITAL DESK</p>
            <h1>Set up your hospital space</h1>
            <p>Add your hospital details once, then keep your availability up to date so people can find the right care quickly.</p>
          </div>
        </div>
        <div className="hospital-desk-steps" aria-label="Hospital setup steps">
          <article><Building2 size={19} /><div><b>1. Hospital details</b><span>Tell people where to find you.</span></div></article>
          <article><BedDouble size={19} /><div><b>2. Live availability</b><span>Share beds and oxygen when ready.</span></div></article>
          <article><Droplets size={19} /><div><b>3. Blood stock</b><span>Keep matching information accurate.</span></div></article>
        </div>
        <form
          ref={formRef}
          className="panel form hospital-registration-form"
          onSubmit={(event) => {
            event.preventDefault();
            registerHospital.mutate(new FormData(event.currentTarget));
          }}
        >
          <label>
            Hospital name
            <input name="name" required placeholder="e.g. City Care Hospital" />
          </label>
          <label>
            Hospital address
            <input name="address" required placeholder="Street, area, city" />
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
            Add my current location
          </button>
          <button disabled={registerHospital.isPending}>
            {registerHospital.isPending ? "Saving…" : "Continue to hospital desk"}
          </button>
        </form>
        </div>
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
      <div className="hospital-desk-page">
      <div className="heading hospital-desk-hero">
        <div>
          <p className="eyebrow">HOSPITAL DESK</p>
          <h1>{hospital.name}</h1>
          <p>Keep your live availability current so patients and care teams can make informed decisions.</p>
        </div>
        <div className="hospital-desk-location"><MapPin size={17} /><span>{hospital.address || "Hospital location"}</span></div>
      </div>
      <section className="hospital-desk-guidance" aria-label="Availability guidance">
        <div><BedDouble size={19} /><span><b>Bed availability</b>Update free ICU and ward beds whenever they change.</span></div>
        <div><Wind size={19} /><span><b>Oxygen supply</b>Share cylinders and litres that are ready for use.</span></div>
        <div><Droplets size={19} /><span><b>Blood stock</b>List units that can be matched to urgent requests.</span></div>
      </section>
      <div className="hospital-desk-sections">
        <HospitalDesk />
        <section className="panel hospital-blood-stock">
          <div className="hospital-section-title"><div><p className="eyebrow">BLOOD INVENTORY</p><h2>Blood stock</h2></div><Droplets size={21} /></div>
          <p>Update the units that are available for emergency matching.</p>
        <Inventory provider={hospital} onChange={() => q.refetch()} />
        </section>
      </div>
      </div>
    </Shell>
  );
}
