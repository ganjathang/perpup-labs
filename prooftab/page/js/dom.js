const PATHS = {
  cross: "M6 6l12 12M18 6L6 18", question: "M8.3 9a3.7 3.7 0 1 1 5.5 3.3c-1.2.6-1.8 1.3-1.8 2.7M12 19v.1",
  down: "M12 4v15M5.5 12.5L12 19l6.5-6.5",
};
export function icon(name, extra = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", `i ${extra}`.trim());
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  return svg;
}
export function node(tag, className, ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children.filter((c) => c !== undefined && c !== null));
  return el;
}
