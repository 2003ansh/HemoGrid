import { Activity } from "lucide-react";

export function Loading({ text = "Loading…" }) {
  return (
    <div className="state">
      <Activity className="spin" />
      {text}
    </div>
  );
}
