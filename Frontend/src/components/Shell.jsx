import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  ClipboardPlus,
  Droplets,
  LogOut,
  MapPinned,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { logout } from "../services/api/auth.api";
import { useAuthStore } from "../store/authStore";
import { roleLabel, roleOf } from "../utils/helpers";

export function Shell({ children }) {
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clear = useAuthStore((s) => s.clear);
  const navigate = useNavigate();
  const role = roleOf(user);
  const displayRole = roleLabel(user);

  const signOut = async () => {
    try {
      if (refreshToken) await logout(refreshToken);
    } catch {
      /* local session is cleared either way */
    }
    clear();
    navigate("/login");
  };

  const isHospital = role === "PROVIDER";
  const links = isHospital
    ? [
        { to: "/dashboard", label: "Dashboard", icon: Activity },
        { to: "/requests", label: "Requests", icon: AlertTriangle },
        { to: "/hospital-desk", label: "Hospital desk", icon: Building2 },
        { to: "/provider", label: "Organization", icon: Building2 },
        { to: "/profile", label: "Profile", icon: UserRound },
      ]
    : [
        { to: "/dashboard", label: "Dashboard", icon: Activity },
        { to: "/map", label: "Map", icon: MapPinned },
        { to: "/hospitals", label: "Hospitals", icon: Building2 },
        { to: "/requests/new", label: "Blood", icon: ClipboardPlus },
        { to: "/requests", label: "Requests", icon: AlertTriangle },
        { to: "/profile", label: "Profile", icon: UserRound },
      ];
  if (!isHospital && role === "USER") {
    links.splice(1, 0, { to: "/hospital-desk", label: "Hospital desk", icon: Building2 });
  }
  if (!isHospital && role === "USER") {
    links.push({ to: "/provider", label: "Organization", icon: Building2 });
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
          <small>{displayRole}</small>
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
        <span className="mobile-title">{isHospital ? "Hospital portal" : "Emergency support"}</span>
        <div className="mobile-actions">
          <button className="mobile-notification" type="button" aria-label="Notifications">
            <Bell size={19} />
          </button>
          <NavLink className="mobile-profile" to="/profile" aria-label="Profile">
            <UserRound size={20} />
          </NavLink>
        </div>
      </header>
      <main className="content">{children}</main>
      <nav className={`mobile-nav${isHospital ? " hospital-mobile-nav" : ""}`} aria-label="Mobile navigation">
        {isHospital ? (
          <>
            <NavLink to="/dashboard" end aria-label="Home"><Activity size={19} /><span>Home</span></NavLink>
            <NavLink to="/requests" aria-label="Requests"><AlertTriangle size={19} /><span>Requests</span></NavLink>
            <NavLink to="/hospital-desk" aria-label="Inventory"><Building2 size={19} /><span>Inventory</span></NavLink>
            <NavLink to="/profile" aria-label="Profile"><UserRound size={19} /><span>Profile</span></NavLink>
          </>
        ) : links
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
