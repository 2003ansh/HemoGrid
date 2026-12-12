import React from "react";

export function Collapsible({ title, description, children, defaultOpen = false }) {
  const opened = React.useRef(false);
  return (
    <details
      className="panel collapsible"
      ref={(node) => {
        if (!node || opened.current || !defaultOpen) return;
        node.open = true;
        opened.current = true;
      }}
    >
      <summary>
        <span>
          <b>{title}</b>
          <small>{description}</small>
        </span>
      </summary>
      <div className="collapse-body">{children}</div>
    </details>
  );
}
