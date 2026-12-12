import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { hospitalsApi } from "../services/api/hospitals.api";
import { profileApi } from "../services/api/profile.api";
import { requestsApi } from "../services/api/requests.api";
import { useAuthStore } from "../store/authStore";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { RequestRecords } from "./RequestRecords";
import { list, roleOf, unwrap } from "../utils/helpers";

export function Requests() {
  const user = useAuthStore((s) => s.user);
  const provider = useQuery({
    queryKey: ["provider"],
    queryFn: profileApi.provider,
    enabled: roleOf(user) === "PROVIDER",
    retry: false,
  });
  const hospitalProfile = unwrap(provider.data);
  const isHospital = hospitalProfile?.category === "HOSPITAL";
  const blood = useQuery({
    queryKey: ["requests"],
    queryFn: () => requestsApi.list(),
    enabled: !isHospital,
  });
  const ownHospital = useQuery({
    queryKey: ["hospital-requests"],
    queryFn: hospitalsApi.mineRequests,
    enabled: !isHospital,
  });
  const incoming = useQuery({
    queryKey: ["hospital-incoming"],
    queryFn: hospitalsApi.incoming,
    enabled: isHospital,
  });
  const openBlood = useQuery({
    queryKey: ["open-requests"],
    queryFn: () => requestsApi.open(),
    enabled: isHospital && hospitalProfile?.verificationStatus === "VERIFIED",
    retry: false,
  });
  const loading =
    (roleOf(user) === "PROVIDER" && provider.isLoading) ||
    (isHospital ? incoming.isLoading : blood.isLoading || ownHospital.isLoading);
  const error = isHospital ? incoming.error : blood.error || ownHospital.error;

  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">{isHospital ? "HOSPITAL REQUESTS" : "YOUR REQUESTS"}</p>
          <h1>{isHospital ? "Requests for your hospital" : "Request records"}</h1>
          {/* <p>
            {isHospital
              ? "Accept or decline a request. Completed frees the bed and adds it back to the available beds."
              : "Each card is one request. Beds, oxygen, and blood stay in separate tabs."}
          </p> */}
        </div>
        {!isHospital && (
          <NavLink className="button" to="/requests/new">
            Create blood request
          </NavLink>
        )}
      </div>
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} />
      ) : (
        <RequestRecords
          mode={isHospital ? "provider" : "user"}
          hospitalTickets={list(isHospital ? incoming.data : ownHospital.data)}
          bloodRequests={list(isHospital ? openBlood.data : blood.data)}
          resources={hospitalProfile?.resources || []}
        />
      )}
    </Shell>
  );
}
