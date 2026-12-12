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
import { ProfileForm } from "../components/ProfileForm";
import { roleLabel, roleOf, unwrap } from "../utils/helpers";

export function Profile() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clear = useAuthStore((s) => s.clear);
  const setUser = useAuthStore((s) => s.setUser);
  const canDonate = roleOf(user) === "USER" || roleOf(user) === "DONOR";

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
  const missingDonor = donor.error?.response?.status === 404;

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

  if (q.isLoading || (canDonate && donor.isLoading)) {
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  }
  if (q.error || (donor.error && !missingDonor)) {
    return (
      <Shell>
        <ErrorState error={q.error || donor.error} />
      </Shell>
    );
  }

  const u = unwrap(q.data);
  const donorProfile = unwrap(donor.data) || {};

  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">ACCOUNT</p>
          <h1>Your profile</h1>
          {canDonate && <p>Account details and donor availability are saved together.</p>}
        </div>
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
        submit={mutation.mutate}
        pending={mutation.isPending}
      />
    </Shell>
  );
}
