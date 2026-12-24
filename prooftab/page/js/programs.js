// The programs on Devnet, folded away under the Solana heading: what they are, and on request whether the bytes
// on the chain are those of our build. It says nothing about proofs: those cover the source code.
import { PROGRAMS } from "./copy.js";
import { DEPLOYED } from "./deployed.js";
import { node } from "./dom.js";
import { openChain } from "./source.js";

export const explorer = (address) => `https://explorer.solana.com/address/${address}?cluster=${DEPLOYED.cluster}`;

/**
 * Reads the programs one after the other with `read` (the kit's chain check) and reports each as "same",
 * "different" or "changeable". Stops at the first one the node does not answer for: the rest is not compared.
 */
export async function compareAll(programs, read, onRow = () => {}) {
  const states = [];
  for (const [i, program] of programs.entries()) {
    const found = await read(program).catch(() => ({ outcome: "unavailable" }));
    if (found.outcome !== "same" && found.outcome !== "different") break;
    states.push(found.outcome === "different" ? "different" : found.authority === null ? "same" : "changeable");
    onRow(i, states[i]);
  }
  return states;
}

export function drawPrograms(root, announce) {
  const button = node("button", "btn", PROGRAMS.compare), status = node("p", "status"), rows = node("ul", "program-rows");
  button.type = "button";
  status.setAttribute("role", "status");
  const items = DEPLOYED.programs.map(({ name, address, sha256 }) => {
    const link = node("a", "out", address);
    Object.assign(link, { href: explorer(address), target: "_blank", rel: "noopener noreferrer" });
    link.setAttribute("aria-label", PROGRAMS.explorer(name, address));
    const state = node("p", "state");
    rows.append(node("li", "", node("p", "name", name), link, node("p", "hash", PROGRAMS.hash(sha256)), state));
    return state;
  });
  button.addEventListener("click", async () => {
    button.disabled = true;
    for (const state of items) { state.textContent = ""; delete state.dataset.state; }
    status.textContent = PROGRAMS.reading(0, items.length);
    const read = await openChain(DEPLOYED).catch(() => async () => ({ outcome: "unavailable" }));
    const states = await compareAll(DEPLOYED.programs, read, (i, state) => {
      items[i].textContent = PROGRAMS.row[state];
      items[i].dataset.state = state;
      status.textContent = PROGRAMS.reading(i + 1, items.length);
    });
    for (const state of items.slice(states.length)) state.textContent = PROGRAMS.row.none;
    status.textContent = PROGRAMS.result(states, items.length);
    button.disabled = false;
    button.textContent = PROGRAMS.again;
    announce?.(status.textContent);
  });
  root.append(node("summary", "", PROGRAMS.title), node("p", "", PROGRAMS.text), button, status, rows);
}
