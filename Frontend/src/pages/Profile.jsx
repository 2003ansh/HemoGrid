import React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { logout } from "../services/api/auth.api";
import { profileApi, saveProfile } from "../services/api/profile.api";
import { useAuthStore } from "../store/authStore";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { Status } from "../components/Status";
import { ProfileForm } from "../components/ProfileForm";
import { LocationFields } from "../components/LocationFields";
import { coordsFrom, fillMyLocation, roleLabel, roleOf, unwrap } from "../utils/helpers";

export function Profile() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clear = useAuthStore((s) => s.clear);
  const setUser = useAuthStore((s) => s.setUser);
  const role = roleOf(user);
  const canDonate = role === "USER" || role === "DONOR";
  const isProvider = role === "PROVIDER";
  const orgFormRef = React.useRef(null);

  const signOut = async () => {
    try {
      if (refreshToken) await logout(refreshToken);
    } catch {
      /* local session is cleared either way */
    }
    clear();
    navigate("/login");
  };

  const q = useQuery({ queryKey: ["profile"], queryFn: profileApi.me });
  const donor = useQuery({
    queryKey: ["donor"],
    queryFn: profileApi.donor,
    enabled: canDonate,
    retry: false,
  });
  const provider = useQuery({
    queryKey: ["provider"],
    queryFn: profileApi.provider,
    enabled: isProvider,
    retry: false,
  });
  const missingDonor = donor.error?.response?.status === 404;
  const missingProvider = provider.error?.response?.status === 404;

  const mutation = useMutation({
    mutationFn: async (input) => {
      const saved = await saveProfile(unwrap(q.data), input);
      if (!canDonate || !input.bloodGroup) return saved;
      const body = { bloodGroup: input.bloodGroup };
      const longitude = String(input.longitude ?? "").trim();
      const latitude = String(input.latitude ?? "").trim();
      const account = unwrap(q.data);
      if (longitude && latitude) {
        body.longitude = Number(longitude);
        body.latitude = Number(latitude);
      } else if (account?.location) {
        body.longitude = account.location.longitude;
        body.latitude = account.location.latitude;
      }
      if (missingDonor) {
        await profileApi.createDonor({ ...body, available: Boolean(input.available) });
        if (roleOf(user) === "USER") setUser({ ...user, role: "DONOR" });
      } else {
        await profileApi.updateDonor(body);
        if (Boolean(input.available) !== Boolean(unwrap(donor.data)?.available)) {
          await profileApi.availability(Boolean(input.available));
        }
      }
      return saved || unwrap(q.data);
    },
    onSuccess: (d) => {
      if (d) {
        setUser({
          ...user,
          ...unwrap(d),
          role: missingDonor && canDonate ? "DONOR" : unwrap(d)?.role || user.role,
        });
      }
      q.refetch();
      donor.refetch();
      toast.success("Profile saved.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const saveOrganization = useMutation({
    mutationFn: async (form) => {
      const shared = {
        name: String(form.get("name") || "").trim(),
        address: String(form.get("address") || "").trim(),
        ...coordsFrom(form),
      };
      if (missingProvider) {
        return profileApi.openProvider({ ...shared, category: form.get("category") || "HOSPITAL" });
      }
      return profileApi.updateProvider(shared);
    },
    onSuccess: () => {
      provider.refetch();
      toast.success("Organization details saved.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (q.isLoading || (canDonate && donor.isLoading) || (isProvider && provider.isLoading)) {
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  }
  if (q.error || (donor.error && !missingDonor) || (provider.error && !missingProvider && isProvider)) {
    return (
      <Shell>
        <ErrorState error={q.error || donor.error || provider.error} />
      </Shell>
    );
  }

  const u = unwrap(q.data);
  const donorProfile = unwrap(donor.data) || {};
  const org = unwrap(provider.data) || {};

  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">ACCOUNT</p>
          <h1>Your profile</h1>
          {isProvider ? (
            <p>Account contact and facility details for your hospital.</p>
          ) : canDonate ? (
            <p>Account details and donor availability are saved together.</p>
          ) : null}
        </div>
        {org.verificationStatus ? <Status value={org.verificationStatus} /> : null}
      </div>

      <section className="panel profile-session">
        <div>
          <b>{user?.name || user?.phone || "Account"}</b>
          <small>{roleLabel(user)}</small>
        </div>
        <button type="button" className="danger profile-signout" onClick={signOut}>
          <LogOut size={16} /> Sign out
        </button>
      </section>

      <ProfileForm
        key={`${u.updatedAt || "account"}-${donorProfile.updatedAt || "donor"}`}
        data={{
          ...u,
          bloodGroup: donorProfile.bloodGroup || "",
          available: Boolean(donorProfile.available),
          location: donorProfile.location || u.location,
        }}
        showDonor={canDonate}
        showLocation={!isProvider}
        submit={mutation.mutate}
        pending={mutation.isPending}
      />

      {isProvider && (
        <section className="panel">
          <h2>{missingProvider ? "Register organization" : "Organization details"}</h2>
          <p>
            {missingProvider
              ? "Save the public hospital name, address, and map location."
              : "Public name, address, and location patients and matching use."}
          </p>
          <form
            ref={orgFormRef}
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              saveOrganization.mutate(new FormData(event.currentTarget));
            }}
          >
            {missingProvider && (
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
              <input name="name" defaultValue={org.name || ""} required />
            </label>
            <label>
              Address
              <input name="address" defaultValue={org.address || ""} required />
            </label>
            <LocationFields longitude={org.location?.longitude} latitude={org.location?.latitude} />
            <button
              type="button"
              className="link"
              onClick={() =>
                fillMyLocation(({ longitude, latitude }) => {
                  orgFormRef.current.longitude.value = longitude;
                  orgFormRef.current.latitude.value = latitude;
                })
              }
            >
              Use my location
            </button>
            <button disabled={saveOrganization.isPending}>
              {saveOrganization.isPending ? "Saving…" : missingProvider ? "Create organization" : "Save organization"}
            </button>
          </form>
        </section>
      )}
    </Shell>
  );
}
