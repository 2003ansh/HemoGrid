import { Activity, Building2, Droplets, Wind } from "lucide-react";
import { toast } from "sonner";

export const unwrap = (data) => data?.data ?? data;

export const list = (data) => {
  const value = unwrap(data);
  return Array.isArray(value) ? value : value?.items || [];
};

export const roleOf = (u) => u?.role || "USER";

const ROLE_LABELS = {
  USER: "User",
  DONOR: "Donor",
  PROVIDER: "Hospital",
  ADMIN: "Admin",
  SUPER_ADMIN: "Super admin",
};

export const roleLabel = (u) => ROLE_LABELS[roleOf(u)] || "User";

export const resourceIcons = { BLOOD: Droplets, OXYGEN: Wind, ICU: Building2, DEFAULT: Activity };

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export const URGENCY = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export function coordsFrom(form) {
  return {
    longitude: Number(form.get("longitude")),
    latitude: Number(form.get("latitude")),
  };
}

export function fillMyLocation(apply) {
  if (!navigator.geolocation) return toast.error("Location is not available in this browser.");
  navigator.geolocation.getCurrentPosition(
    (position) => apply({ longitude: position.coords.longitude, latitude: position.coords.latitude }),
    () => toast.error("Location permission was not granted."),
  );
}
