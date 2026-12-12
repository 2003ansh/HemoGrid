import { useQuery } from "@tanstack/react-query";
import { hospitalsApi } from "../services/api/hospitals.api";
import { requestsApi } from "../services/api/requests.api";
import { RequestRecords } from "../pages/RequestRecords";
import { ErrorState } from "./ErrorState";
import { Loading } from "./Loading";
import { list } from "../utils/helpers";

export function ProviderRequestRecords({ provider }) {
  const incoming = useQuery({
    queryKey: ["hospital-incoming"],
    queryFn: hospitalsApi.incoming,
    enabled: provider.category === "HOSPITAL",
    retry: false,
  });
  const open = useQuery({
    queryKey: ["open-requests"],
    queryFn: () => requestsApi.open(),
    enabled: provider.verificationStatus === "VERIFIED",
    retry: false,
  });

  if (provider.category === "HOSPITAL" && incoming.isLoading) return <Loading />;
  if (provider.category === "HOSPITAL" && incoming.error && incoming.error.response?.status !== 403) {
    return <ErrorState error={incoming.error} />;
  }

  return (
    <RequestRecords
      mode="provider"
      hospitalTickets={provider.category === "HOSPITAL" ? list(incoming.data) : []}
      bloodRequests={list(open.data)}
      resources={provider.resources || []}
    />
  );
}
