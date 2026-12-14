import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { profileApi } from "../services/api/profile.api";
import { FALLBACK_CENTER, toLatLng } from "../utils/geo";
import { unwrap } from "../utils/helpers";

/**
 * Resolves search center from: explicit override → browser geolocation (once) →
 * saved profile location → fallback. Avoids repeated permission prompts.
 */
export function useMapLocation({ enabled = true } = {}) {
  const [center, setCenter] = useState(FALLBACK_CENTER);
  const [source, setSource] = useState("fallback");
  const [permission, setPermission] = useState("idle");
  const askedRef = useRef(false);
  const sourceRef = useRef("fallback");

  const profile = useQuery({
    queryKey: ["profile-me"],
    queryFn: profileApi.me,
    enabled,
    staleTime: 60_000,
  });

  const saved = toLatLng(unwrap(profile.data)?.location);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  useEffect(() => {
    if (!enabled || askedRef.current) return;
    askedRef.current = true;

    if (!navigator.geolocation) {
      setPermission("unsupported");
      return;
    }

    setPermission("prompting");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCenter({ lat: position.coords.latitude, lng: position.coords.longitude });
        setSource("browser");
        setPermission("granted");
      },
      () => setPermission("denied"),
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 300_000 },
    );
  }, [enabled]);

  useEffect(() => {
    if (!saved) return;
    if (sourceRef.current === "browser" || sourceRef.current === "manual" || sourceRef.current === "request") {
      return;
    }
    setCenter(saved);
    setSource("profile");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved?.lat, saved?.lng]);

  const useBrowserLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setPermission("unsupported");
      return;
    }
    setPermission("prompting");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCenter({ lat: position.coords.latitude, lng: position.coords.longitude });
        setSource("browser");
        setPermission("granted");
      },
      () => setPermission("denied"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }, []);

  const setManualCenter = useCallback((next, nextSource = "manual") => {
    if (!next || !Number.isFinite(next.lat) || !Number.isFinite(next.lng)) return;
    setCenter(next);
    setSource(nextSource);
  }, []);

  return {
    center,
    source,
    permission,
    savedLocation: saved,
    profileLoading: profile.isLoading,
    setManualCenter,
    useBrowserLocation,
  };
}
