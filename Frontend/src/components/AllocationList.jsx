import { Status } from "./Status";

export function AllocationList({ items }) {
  if (!items.length) return <div className="state">No allocations yet.</div>;
  return (
    <div className="request-list">
      {items.map((item) => (
        <div className="request-row" key={item.id}>
          <div>
            <b>
              {item.resourceType} · {item.quantity}
            </b>
            <small>{item.decision}</small>
          </div>
          <Status value={item.status} />
        </div>
      ))}
    </div>
  );
}
