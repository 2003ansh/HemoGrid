import React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Droplets } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { requestOtp, verifyOtp } from "../services/api/auth.api";
import { profileApi } from "../services/api/profile.api";
import { useAuthStore } from "../store/authStore";
import { LocationFields } from "../components/LocationFields";
import { BLOOD_GROUPS, fillMyLocation, unwrap } from "../utils/helpers";

export function Login() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const setUser = useAuthStore((s) => s.setUser);
  const [requested, setRequested] = React.useState(false);
  const [identity, setIdentity] = React.useState("");
  const [purpose, setPurpose] = React.useState("LOGIN");
  const [accountType, setAccountType] = React.useState("USER");
  const signupRef = React.useRef(null);
  const formRef = React.useRef(null);

  const finishRegistration = async (session) => {
    const details = signupRef.current;
    setAuth({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      user: session.user,
    });
    if (!details) {
      navigate("/dashboard");
      return;
    }
    try {
      if (details.accountType === "HOSPITAL") {
        await profileApi.openProvider({
          category: "HOSPITAL",
          name: details.hospitalName,
          address: details.address,
          longitude: Number(details.longitude),
          latitude: Number(details.latitude),
        });
        setUser({ ...session.user, role: "PROVIDER" });
        navigate("/hospital-desk");
        return;
      }
      const coords = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error("Allow location so the blood group can be saved."));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (position) =>
            resolve({ longitude: position.coords.longitude, latitude: position.coords.latitude }),
          () => reject(new Error("Allow location so the blood group can be saved.")),
        );
      });
      await profileApi.createDonor({ bloodGroup: details.bloodGroup, ...coords, available: true });
      setUser({ ...session.user, role: "DONOR" });
      navigate("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error && !error.response ? error.message : errorMessage(error));
      navigate(details.accountType === "HOSPITAL" ? "/hospital-desk" : "/donor");
    }
  };

  const request = useMutation({
    mutationFn: requestOtp,
    onSuccess: (data) => {
      const value = unwrap(data);
      if (value?.accessToken && value?.refreshToken) {
        finishRegistration(value);
        return;
      }
      setRequested(true);
      toast.success("A code was requested.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const verify = useMutation({
    mutationFn: verifyOtp,
    onSuccess: (data) => {
      const value = unwrap(data);
      if (!value?.accessToken || !value?.refreshToken) {
        return toast.error("The server did not return a session.");
      }
      finishRegistration(value);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!requested) {
      const phone = String(form.get("phone") || "").trim();
      const nextPurpose = form.get("purpose");
      signupRef.current =
        nextPurpose === "REGISTER"
          ? {
              accountType: form.get("accountType"),
              name: String(form.get("name") || "").trim(),
              bloodGroup: form.get("bloodGroup"),
              hospitalName: String(form.get("hospitalName") || "").trim(),
              address: String(form.get("address") || "").trim(),
              longitude: form.get("longitude"),
              latitude: form.get("latitude"),
            }
          : null;
      setIdentity(phone);
      setPurpose(nextPurpose);
      request.mutate({ phone, purpose: nextPurpose });
    } else {
      verify.mutate({
        phone: identity,
        purpose,
        otp: String(form.get("otp") || "").trim(),
        name: signupRef.current?.name,
      });
    }
  };

  return (
    <main className="auth">
      <section className="auth-card">
        <div className="brand">
          <Droplets /> HemoGrid
        </div>
        <h1>{requested ? "Verify your sign-in" : "Emergency resources, connected"}</h1>
        <p>
          {requested
            ? "Enter the one-time code sent to your phone to continue."
            : "Sign in, or register as a user or a hospital."}
        </p>
        <form ref={formRef} onSubmit={submit}>
          {!requested && (
            <label>
              Purpose
              <select name="purpose" value={purpose} onChange={(event) => setPurpose(event.target.value)}>
                <option value="LOGIN">Sign in</option>
                <option value="REGISTER">Create account</option>
              </select>
            </label>
          )}
          <label>
            Phone number
            <input
              required
              name="phone"
              type="tel"
              defaultValue={identity}
              disabled={requested}
              placeholder="+9198XXXXXXXX"
              pattern="^\+[1-9]\d{7,14}$"
              title="Include your country code, for example +919876543210"
            />
          </label>
          {!requested && purpose === "REGISTER" && (
            <>
              <label>
                Register as
                <select
                  name="accountType"
                  value={accountType}
                  onChange={(event) => setAccountType(event.target.value)}
                >
                  <option value="USER">User</option>
                  <option value="HOSPITAL">Hospital</option>
                </select>
              </label>
              <label>
                Name
                <input required name="name" maxLength={120} />
              </label>
              {accountType === "USER" && (
                <label>
                  Blood group
                  <select name="bloodGroup" required defaultValue="">
                    <option value="" disabled>
                      Select
                    </option>
                    {BLOOD_GROUPS.map((group) => (
                      <option key={group}>{group}</option>
                    ))}
                  </select>
                </label>
              )}
              {accountType === "HOSPITAL" && (
                <>
                  <label>
                    Hospital name
                    <input required name="hospitalName" maxLength={160} />
                  </label>
                  <label>
                    Address
                    <input required name="address" maxLength={300} />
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
                </>
              )}
            </>
          )}
          {requested && (
            <label>
              One-time code
              <input
                required
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6,8}"
              />
            </label>
          )}
          <button disabled={request.isPending || verify.isPending}>
            {requested ? "Verify and continue" : "Request code"}
          </button>
        </form>
        {requested && (
          <button className="link" onClick={() => setRequested(false)}>
            Use a different number
          </button>
        )}
        <small>Enter your phone number with its country code, for example +91 98765 43210.</small>
      </section>
    </main>
  );
}
