import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Protected } from "./components/Protected";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Requests } from "./pages/Requests";
import { RequestForm } from "./pages/RequestForm";
import { RequestDetail } from "./pages/RequestDetail";
import { HospitalsPage } from "./pages/Hospitals";
import { HospitalDeskPage } from "./pages/HospitalDeskPage";
import { Profile } from "./pages/Profile";
import { Provider } from "./pages/Provider";
import { Admin } from "./pages/Admin";
import { NearbyMap } from "./pages/NearbyMap";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/dashboard"
          element={
            <Protected>
              <Dashboard />
            </Protected>
          }
        />
        <Route
          path="/map"
          element={
            <Protected>
              <NearbyMap />
            </Protected>
          }
        />
        <Route
          path="/requests"
          element={
            <Protected>
              <Requests />
            </Protected>
          }
        />
        <Route
          path="/requests/new"
          element={
            <Protected>
              <RequestForm />
            </Protected>
          }
        />
        <Route
          path="/requests/:id"
          element={
            <Protected>
              <RequestDetail />
            </Protected>
          }
        />
        <Route
          path="/hospitals"
          element={
            <Protected>
              <HospitalsPage />
            </Protected>
          }
        />
        <Route
          path="/hospital-desk"
          element={
            <Protected roles={["USER", "PROVIDER"]}>
              <HospitalDeskPage />
            </Protected>
          }
        />
        <Route
          path="/profile"
          element={
            <Protected>
              <Profile />
            </Protected>
          }
        />
        <Route path="/donor" element={<Navigate to="/profile" replace />} />
        <Route
          path="/provider"
          element={
            <Protected roles={["USER", "PROVIDER"]}>
              <Provider />
            </Protected>
          }
        />
        <Route
          path="/admin"
          element={
            <Protected roles={["ADMIN", "SUPER_ADMIN"]}>
              <Admin />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
