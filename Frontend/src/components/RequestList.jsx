import React from "react";
import { NavLink } from "react-router-dom";
import { Activity } from "lucide-react";
import { Status } from "./Status";
import { resourceIcons } from "../utils/helpers";

export function RequestList({ items }) {
  return (
    <div className="request-list">
      {items.map((r) => (
        <NavLink className="request-row" key={r.id || r._id} to={`/requests/${r.id || r._id}`}>
          <div className="resource-dot">
            {React.createElement(resourceIcons[r.category] || Activity)}
          </div>
          <div>
            <b>{r.category || "Emergency resource"} request</b>
            <small>
              {r.quantity ? `${r.quantity} ${r.unit || ""}` : "Quantity not provided"} ·{" "}
              {r.urgency || "Standard"}
            </small>
          </div>
          <Status value={r.status} />
        </NavLink>
      ))}
    </div>
  );
}
