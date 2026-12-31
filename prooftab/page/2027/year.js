import { STATEMENT } from "./claim.js";
import { runCheck } from "./check.js";

// Word, mark, tone and sentence for everything that can happen. The marks are those of the nine answers.
export const SAID = {
  running: { word: "Checking…", state: "open", text: "Your device is going through the proof." },
  busy: { word: "Checking…", state: "open", text: "Busy. Trying again." },
  proved: { word: "Proved.", state: "yes", text: "Your own device checked every step." },
  refused: { word: "Refused.", state: "no", text: "In this copy the statement stands where its proof belongs. Saying something does not prove it, so the checker said no." },
  "refused-proof": { word: "Not proved.", state: "no", tone: "bad", text: "The checker refused this proof, which should have passed." },
  accepted: { word: "Accepted.", state: "yes", tone: "bad", text: "This copy should have been refused. Something is wrong here." },
  "other-refusal": { word: "Not confirmed.", state: "open", tone: "bad", text: "The checker stopped for another reason than the expected one. Details has its words." },
  statement: { word: "Not confirmed.", state: "open", tone: "bad", text: "These files prove a different statement from the one on this page." },
  download: { word: "Not checked.", state: "open", text: "A file did not arrive as it should. Reload the page and try again." },
  timeout: { word: "Not checked.", state: "open", text: "The check stopped answering. Reload the page and try again." },
  unsupported: { word: "Not checked.", state: "open", text: "This browser cannot run the checker. Try a current one." },
  unknown: { word: "Not checked.", state: "open", text: "The check ended with an error. Details has what was reported." },
};

const element = (tag, text, className) => Object.assign(document.createElement(tag), { textContent: text, ...(className && { className }) });

function show(slot, kind) {
  const { word, state, tone, text } = SAID[kind];
  const mark = element("p", word, "pa-word");
  mark.dataset.state = state;
  slot.dataset.kind = kind;
  if (tone) slot.dataset.tone = tone; else delete slot.dataset.tone;
  slot.replaceChildren(mark, element("p", text));
}

function init(root) {
  const buttons = [...root.querySelectorAll("button[data-run]")];
  const raw = root.querySelector("[data-raw]");
  const said = new Map();
  let running = false;
  root.querySelector("[data-statement]").textContent = STATEMENT;
  // Everything the page needs has arrived, so the sentence about a missing start goes.
  root.querySelector(".year-load").remove();

  for (const button of buttons) {
    const which = button.dataset.run;
    button.hidden = false;
    button.addEventListener("click", async () => {
      // Not `disabled`: the button keeps the keyboard focus while the check runs.
      if (running) return;
      running = true;
      for (const other of buttons) other.setAttribute("aria-disabled", "true");
      const slot = root.querySelector(`[data-result="${which}"]`);
      if (which === "proof") delete root.dataset.proved;
      show(slot, "running");
      const onBusy = (busy) => show(slot, busy ? "busy" : "running");
      const result = await runCheck(which, { onBusy }).catch((error) => ({ kind: "unknown", raw: String(error?.message ?? error) }));
      show(slot, result.kind);
      if (result.kind === "proved") root.dataset.proved = "";
      said.set(which, `${which === "proof" ? "Proof" : "Altered proof"}: ${result.raw}`);
      raw.hidden = false;
      raw.replaceChildren(raw.firstElementChild, ...[...said.values()].map((text) => {
        const pre = element("pre", "");
        pre.append(element("code", text));
        return pre;
      }));
      running = false;
      for (const other of buttons) other.removeAttribute("aria-disabled");
    });
  }
}

if (typeof document !== "undefined") init(document.querySelector(".year"));
