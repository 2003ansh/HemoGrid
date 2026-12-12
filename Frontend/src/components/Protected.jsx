import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { roleOf } from "../utils/helpers";

export function Protected({ children, roles }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(roleOf(user))) return <Navigate to="/dashboard" replace />;
  return children;
}
