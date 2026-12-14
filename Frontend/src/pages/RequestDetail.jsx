import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MapPinned } from "lucide-react";
import { errorMessage } from "../services/api/client";
import { requestsApi } from "../services/api/requests.api";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { Status } from "../components/Status";
import { AllocationList } from "../components/AllocationList";
import { SameGroupMatches } from "./SameGroupMatches";
import { unwrap } from "../utils/helpers";

export function RequestDetail() {
  const { id } = useParams();
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ["request", id],
    queryFn: () => requestsApi.get(id),
  });
  const fulfillment = useQuery({
    queryKey: ["fulfillment", id],
    queryFn: () => requestsApi.fulfillment(id),
    enabled: !!q.data,
  });
  const cancel = useMutation({
    mutationFn: () => requestsApi.cancel(id),
    onSuccess: () => {
      toast.success("Request cancellation sent.");
      client.invalidateQueries({ queryKey: ["request", id] });
      client.invalidateQueries({ queryKey: ["matches", id] });
      client.invalidateQueries({ queryKey: ["fulfillment", id] });
      client.invalidateQueries({ queryKey: ["requests"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (q.isLoading) {
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  }
  if (q.error) {
    return (
      <Shell>
        <ErrorState error={q.error} />
      </Shell>
    );
  }

  const r = unwrap(q.data);
  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">REQUEST TRACKING</p>
          <h1>{r.category || "Emergency resource"} request</h1>
          <p>Reference: {r.id || r._id}</p>
        </div>
        <Status value={r.status} />
      </div>
      <section className="panel details">
        <div>
          <span>Urgency</span>
          <b>{r.urgency || "—"}</b>
        </div>
        <div>
          <span>Quantity</span>
          <b>
            {r.quantity || "—"} {r.unit}
          </b>
        </div>
        <div>
          <span>Required by</span>
          <b>{r.requiredBy ? new Date(r.requiredBy).toLocaleString() : "—"}</b>
        </div>
        {r.bloodGroup && (
          <div>
            <span>Blood group</span>
            <b>{r.bloodGroup}</b>
          </div>
        )}
      </section>
      {r.category === "BLOOD" && r.bloodGroup && (
        <>
          <div className="heading-actions" style={{ marginBottom: 12 }}>
            <Link className="button" to={`/map?requestId=${r.id}`}>
              <MapPinned size={16} /> View matches on map
            </Link>
          </div>
          <SameGroupMatches requestId={r.id} bloodGroup={r.bloodGroup} />
        </>
      )}
      <section className="panel">
        <h2>Fulfillment</h2>
        {fulfillment.isLoading ? (
          <Loading />
        ) : fulfillment.error ? (
          <ErrorState error={fulfillment.error} />
        ) : (
          <AllocationList items={unwrap(fulfillment.data)?.allocations || []} />
        )}
        {!["FULFILLED", "CANCELLED", "EXPIRED"].includes(r.status) && (
          <button
            className="danger"
            disabled={cancel.isPending}
            onClick={() => confirm("Cancel this emergency request?") && cancel.mutate()}
          >
            Cancel request
          </button>
        )}
      </section>
    </Shell>
  );
}
