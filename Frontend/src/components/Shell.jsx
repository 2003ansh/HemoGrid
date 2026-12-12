import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Building2,
  ClipboardPlus,
  Droplets,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { logout } from "../services/api/auth.api";
import { useAuthStore } from "../store/authStore";
import { roleOf } from "../utils/helpers";

export function Shell({ children }) {
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clear = useAuthStore((s) => s.clear);
  const navigate = useNavigate();
  const role = roleOf(user);

  const signOut = async () => {
    try {
      if (refreshToken) await logout(refreshToken);
    } catch {
      /* local session is cleared either way */
    }
    clear();
    navigate("/login");
  };

  const links = [
    { to: "/dashboard", label: "Dashboard", icon: Activity },
    { to: "/hospitals", label: "Hospitals", icon: Building2 },
    { to: "/requests/new", label: "Blood", icon: ClipboardPlus },
    { to: "/requests", label: "Requests", icon: AlertTriangle },
    { to: "/profile", label: "Profile", icon: UserRound },
  ];
  if (role === "USER" || role === "PROVIDER") {
    links.splice(1, 0, { to: "/hospital-desk", label: "Hospital desk", icon: Building2 });
  }
  if (role === "USER" || role === "PROVIDER") {
    links.push({ to: "/provider", label: "Provider center", icon: Building2 });
  }
  if (["ADMIN", "SUPER_ADMIN"].includes(role)) {
    links.push({ to: "/admin", label: "Administration", icon: ShieldCheck });
  }

  return (
    <div className="app">
      <aside>
        <div className="brand">
          <Droplets /> HemoGrid
        </div>
        <nav>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to}>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="account">
          <b>{user?.name || user?.phone || "Account"}</b>
          <small>{role}</small>
          <button className="link" onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <header>
        <div className="mobile-brand">
          <Droplets size={20} />
          <span>HemoGrid</span>
        </div>
        <span className="mobile-title">Emergency support</span>
        <NavLink className="mobile-profile" to="/profile" aria-label="Profile">
          <UserRound size={20} />
        </NavLink>
      </header>
      <main className="content">{children}</main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {links
          .filter((link) => link.to !== "/profile")
          .slice(0, 5)
          .map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} aria-label={label}>
              <Icon size={19} />
              <span>{label.replace(" center", "")}</span>
            </NavLink>
          ))}
      </nav>
    </div>
  );
}
