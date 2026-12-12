import { AlertTriangle } from "lucide-react";
import { errorMessage } from "../services/api/client";

export function ErrorState({ error }) {
  return (
    <div className="state error">
      <AlertTriangle />
      {errorMessage(error)}
    </div>
  );
}
