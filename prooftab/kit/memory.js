// Remembers in this browser which parts were already checked here. An entry is the checker's own report.
// Its key is the complete question: the checker, the exact file, the selected declarations, the wanted
// texts and the wanted bytes with their theorem, relation and argument. A report that answers nothing about
// the wanted names is kept without them, so that programs with common parts can share it.
import { readHead } from "./join.js";

const STORE = "reports";
/** How long the browser's storage may take to open. */
const OPEN_LIMIT_MS = 3000;

function request(r) {
  return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
}

/** An open that waits behind another tab's connection gets no answer at all, so it has a limit. */
function opened(opening) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      opening.onsuccess = () => opening.result.close();
      reject(new Error("the browser's storage does not answer"));
    }, OPEN_LIMIT_MS);
    request(opening).finally(() => clearTimeout(timer)).then(resolve, reject);
  });
}

export async function openMemory(name = "prooftab") {
  const opening = indexedDB.open(name, 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
  const db = await opened(opening);
  const store = (mode) => db.transaction(STORE, mode).objectStore(STORE);
  return {
    get: (key) => request(store("readonly").get(key)),
    put: (key, value) => request(store("readwrite").put(value, key)),
    remove: (keys) => Promise.all(keys.map((key) => request(store("readwrite").delete(key)))),
    clear: () => request(store("readwrite").clear()),
  };
}

/** `question` is `{ show, theorem, bytes?: { relation, argument } }`, or nothing for a report without answers. */
const keyOf = (checker, part, question) => JSON.stringify([2, checker, part.sha256, part.check,
  question ? [[...question.show].sort(), question.bytes ? [question.theorem, question.bytes.relation, question.bytes.argument] : null] : null]);

const wantedNames = ({ show, theorem, bytes }) => new Set(bytes ? [...show, theorem] : show);

/** Whether the report says nothing beyond its lines, and has none of the wanted declarations as checked. */
function isSilent(report, question) {
  const { shown, claim } = readHead(report);
  const wanted = wantedNames(question);
  return Object.keys(shown).length === 0 && claim === undefined && !report.split("\n").slice(1).some((line) => {
    const [, state, , , ...names] = line.split("\t");
    return state === "checked" && names.some((name) => wanted.has(name));
  });
}

/** Whether everything the report says was asked for in exactly this way. */
function answers(report, question) {
  const { shown, claim = {} } = readHead(report);
  const { show, theorem, bytes } = question;
  return Object.keys(shown).every((name) => show.includes(name))
    && Object.entries(claim).every(([name, { relation, argument }]) => name === theorem && relation === bytes?.relation && argument === bytes?.argument);
}

/** An earlier report `{ report, when }` for exactly this question, or undefined. */
export async function recall(memory, checker, part, question) {
  const exact = await memory.get(keyOf(checker, part, question));
  if (exact && answers(exact.report, question)) return exact;
  const silent = await memory.get(keyOf(checker, part));
  return silent && isSilent(silent.report, question) ? silent : undefined;
}

export const store = (memory, checker, part, question, report) =>
  memory.put(keyOf(checker, part, isSilent(report, question) ? undefined : question), { report, when: Date.now() });

/** Forgets what `recall` would find for this question. */
export const forget = (memory, checker, part, question) => memory.remove([keyOf(checker, part, question), keyOf(checker, part)]);
