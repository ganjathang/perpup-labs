// What a tile of the board says, which question comes next, and what a saved check is worth. Pure.
import { megabytes, TEN } from "./copy.js";
import { NOTHING_UNDER } from "./pieces.js";
import { QUESTIONS } from "./questions.js";

export const sizeText = (bytes) => (bytes < NOTHING_UNDER ? "nothing to download" : `${megabytes(bytes)} MB`);
const spokenSize = (bytes) => (bytes < NOTHING_UNDER ? "Nothing to download" : `${megabytes(bytes)} megabytes`);
const capital = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * A record counts only for exactly the statements and the pieces this page pins now. It says when this browser
 * checked them; the pieces themselves may since have been dropped. Anything else is not a check.
 */
export function recordValid(record, claim, proof) {
  if (!record?.statements || !claim || proof?.status !== "ready") return false;
  const pinned = statements(claim);
  return record.parts?.length === proof.parts.length && proof.parts.every((part, i) => part.sha256 === record.parts[i])
    && Object.keys(record.statements).length === Object.keys(pinned).length
    && Object.entries(pinned).every(([name, print]) => record.statements[name] === print);
}

export const statements = (claim) => ({ [claim.theorem]: claim.statement, ...claim.also });

/** `info`: `{ proof, checked, started, phone, supported }`. */
export function tile(question, { proof, checked, started, phone, supported }) {
  const n = QUESTIONS.length, head = `Question ${question.id} of ${n}. ${question.ask}`;
  const made = (kind, line, said, share = 0) => ({ kind, line, share, aria: `${head} ${said}` });
  if (!supported) return made("readonly", "Read only", "Read only.");
  if (!proof || proof.status === "loading") return made("waiting", "", "Not checked yet.");
  if (proof.status === "unpackaged") return made("unpackaged", "Not packaged yet", "Not packaged in this development build.");
  if (proof.status === "broken") return made("unpackaged", "Can't start", "The checker didn't load.");
  if (checked) return made("checked", "Checked", "Checked in this browser.");
  const done = proof.known.size, total = proof.parts.length;
  if (started && done > 0 && done < total) return made("paused", `${done} of ${total} pieces`, `Paused, ${done} of ${total} pieces.`, done / total);
  const bytes = proof.missing;
  if (question.heavy && phone && bytes >= NOTHING_UNDER) return made("heavy", TEN.phone.line, TEN.phone.title);
  return made("ready", capital(sizeText(bytes)), `Not checked yet. ${spokenSize(bytes)}.`);
}

/** The next unchecked question after `id` in board order, going round, that can be checked here. */
export function nextUnchecked(id, canCheck, checked) {
  for (let step = 1; step < QUESTIONS.length; step++) {
    const next = QUESTIONS[(id - 1 + step) % QUESTIONS.length];
    if (!checked.has(next.id) && canCheck(next.id)) return next;
  }
  return undefined;
}

/**
 * Whether a press on the main button counts. A button that has only just changed is not the one that was meant,
 * so presses wait out `gap`. A check is the exception: it is held back only when this button was itself just
 * pressed, which is the second press of a double press.
 */
export const takesPress = ({ action, now, pressable, pressedAt, repeated, gap }) => now >= pressable || (action === "check" && !repeated && now - pressedAt >= gap);
