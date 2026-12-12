import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { requestsApi } from "../services/api/requests.api";

export function ProviderInbox({ items, resources }) {
  const client = useQueryClient();
  const respond = useMutation({
    mutationFn: ({ id, body }) => requestsApi.respond(id, body),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["open-requests"] });
      toast.success("Response sent.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!items.length) return <div className="state">No open requests in range.</div>;

  return (
    <div className="request-list">
      {items.map((request) => (
        <form
          className="request-row"
          key={request.id}
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const decision = form.get("decision");
            const body = { decision, resourceId: form.get("resourceId") };
            if (decision === "ACCEPT") body.quantity = Number(form.get("quantity"));
            respond.mutate({ id: request.id, body });
          }}
        >
          <div>
            <b>
              {request.category} · {request.quantity} {request.unit}
            </b>
            <small>
              {request.urgency}
              {request.bloodGroup ? ` · blood group ${request.bloodGroup}` : ""} ·{" "}
              {Math.round(request.distanceMeters || 0)} m
            </small>
          </div>
          <select name="resourceId" required>
            <option value="">Resource</option>
            {resources.map((resource) => (
              <option key={resource.id} value={resource.id}>
                {resource.type}
                {resource.bloodGroup ? ` ${resource.bloodGroup}` : ""}
              </option>
            ))}
          </select>
          <input name="quantity" type="number" min="1" placeholder="Quantity" />
          <select name="decision" defaultValue="ACCEPT">
            <option value="ACCEPT">Accept</option>
            <option value="DECLINE">Decline</option>
          </select>
          <button type="submit" disabled={respond.isPending}>
            Respond
          </button>
        </form>
      ))}
    </div>
  );
}
