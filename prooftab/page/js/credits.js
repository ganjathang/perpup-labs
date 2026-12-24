// The footer under every screen: what the page uses from whom, each name with its address. The addresses are
// those of the pinned list of sources, without the version; only our own repository is named here.
import { FOOTER } from "./copy.js";
import { node } from "./dom.js";
import { PINS } from "./pins.js";

const [lean, leanSvm] = PINS.origin.library.links.map((link) => link.url);
const repository = (url) => url.split("/").slice(0, 5).join("/");
const owner = (url) => url.split("/").slice(0, 4).join("/");
const checker = PINS.origin.checker.repository;

export const CREDIT_LINKS = {
  nanoda: checker,
  "Chris Bailey": owner(checker),
  "Lean 4": repository(lean),
  "lean-svm": repository(leanSvm),
  "Anatoly Yakovenko": owner(leanSvm),
  "percolator-lean": repository(PINS.origin.proof.upstream[0].url),
  "PerpUp Labs": "https://github.com/ganjathang/perpup-labs",
  "Read the guide": "https://github.com/ganjathang/perpup-labs/tree/main/prooftab",
};

/** `words [name] words` as `[[words], [name, address], [words]]`. A name without an address is a mistake. */
export const segments = (text) => text.split(/\[([^\]]+)\]/).map((words, i) => {
  if (i % 2 === 0) return [words];
  if (!CREDIT_LINKS[words]) throw new Error(`no address for ${words}`);
  return [words, CREDIT_LINKS[words]];
});

function link(words, address) {
  const a = node("a", "", words);
  a.href = address;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

const words = (className, text) => node("p", className, ...segments(text).map(([said, address]) => (address ? link(said, address) : said)));

/** The notices of the checker and of what is compiled into it, fetched when somebody asks for them. */
function licences() {
  const summary = node("summary", "link", FOOTER.licenses), body = node("pre", "");
  const box = node("details", "licences", summary, body);
  body.tabIndex = 0;
  let asked = false;
  box.addEventListener("toggle", () => {
    if (!box.open || asked) return;
    asked = true;
    import("./notices.js").then(({ NOTICES }) => { body.textContent = NOTICES; },
      () => { asked = false; body.textContent = FOOTER.licensesFailed; });
  });
  return box;
}

/** One line that is always there, and the two paragraphs behind a button that starts closed. */
export function drawFooter(root) {
  root.replaceChildren(words("line", FOOTER.line), words("guide", FOOTER.guide), node("details", "", node("summary", "link", FOOTER.more), ...FOOTER.about.map((text) => words("", text))), licences());
}
