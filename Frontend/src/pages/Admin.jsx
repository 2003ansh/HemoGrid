import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { adminApi } from "../services/api/admin.api";
import { Shell } from "../components/Shell";
import { Loading } from "../components/Loading";
import { ErrorState } from "../components/ErrorState";
import { Status } from "../components/Status";
import { list, roleLabel, unwrap } from "../utils/helpers";

export function Admin() {
  const client = useQueryClient();
  const users = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => adminApi.users(),
  });
  const resources = useQuery({
    queryKey: ["admin-resources"],
    queryFn: adminApi.resources,
  });
  const audit = useQuery({
    queryKey: ["audit"],
    queryFn: () => adminApi.auditLogs(),
  });
  const deactivate = useMutation({
    mutationFn: ({ id, reason }) => adminApi.deactivate(id, reason),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin-users"] });
      client.invalidateQueries({ queryKey: ["audit"] });
      toast.success("User deactivated.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Operations overview</h1>
          <p>Use this area to review accounts and manage hospital verification.</p>
        </div>
      </div>
      <section className="stats">
        {["Resource summary", "Users", "Audit activity"].map((x, i) => (
          <div className="panel stat" key={x}>
            <span>{x}</span>
            <b>
              {i === 0
                ? resources.isLoading
                  ? "…"
                  : "Available"
                : i === 1
                  ? users.isLoading
                    ? "…"
                    : list(users.data).length
                  : audit.isLoading
                    ? "…"
                    : list(audit.data).length}
            </b>
          </div>
        ))}
      </section>
      <section className="panel">
        <h2>Resource availability summary</h2>
        {resources.isLoading ? (
          <Loading />
        ) : resources.error ? (
          <ErrorState error={resources.error} />
        ) : (
          <pre>{JSON.stringify(unwrap(resources.data), null, 2)}</pre>
        )}
      </section>
      <section className="panel">
        <h2>Users</h2>
        {users.isLoading ? (
          <Loading />
        ) : users.error ? (
          <ErrorState error={users.error} />
        ) : (
          <div className="request-list">
            {list(users.data).map((u) => (
              <div className="request-row" key={u.id || u._id}>
                <div className="resource-dot">
                  <UserRound />
                </div>
                <div>
                  <b>{u.name || u.phone || u.email || u.id}</b>
                  <small>{roleLabel(u)}</small>
                </div>
                <Status value={u.status} />
                {u.status === "ACTIVE" && (
                  <button
                    className="danger"
                    type="button"
                    onClick={() => {
                      const reason = window.prompt("Reason for deactivation");
                      if (reason?.trim()) deactivate.mutate({ id: u.id, reason: reason.trim() });
                    }}
                  >
                    Deactivate
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </Shell>
  );
}
