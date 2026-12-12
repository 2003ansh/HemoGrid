export function Status({ value }) {
  return (
    <span className={`status ${String(value || "unknown").toLowerCase()}`}>
      {String(value || "Unknown").replaceAll("_", " ")}
    </span>
  );
}
