export const MARKER_KINDS = {
  hospital: {
    label: "Hospital",
    short: "H",
    color: "#b91c1c",
    bg: "#ef4444",
  },
  blood_bank: {
    label: "Blood bank",
    short: "B",
    color: "#9f1239",
    bg: "#ffe4e6",
  },
  donor: {
    label: "Donor",
    short: "D",
    color: "#854d0e",
    bg: "#facc15",
  },
  provider: {
    label: "Resource",
    short: "R",
    color: "#1d4ed8",
    bg: "#dbeafe",
  },
  search: {
    label: "Search",
    short: "●",
    color: "#5b21b6",
    bg: "#ede9fe",
  },
};

export function kindForProviderCategory(category) {
  if (category === "HOSPITAL") return "hospital";
  if (category === "BLOOD_BANK") return "blood_bank";
  return "provider";
}

export function createMarkerContent(kind, { selected = false } = {}) {
  const style = MARKER_KINDS[kind] || MARKER_KINDS.provider;
  const el = document.createElement("button");
  el.type = "button";
  el.className = `map-marker${selected ? " is-selected" : ""}`;
  el.style.setProperty("--marker-color", style.color);
  el.style.setProperty("--marker-bg", style.bg);
  el.setAttribute("aria-label", style.label);
  el.innerHTML = `<span>${style.short}</span>`;
  return el;
}
