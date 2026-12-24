// The one object of the story: a slab made of the real pages of the proof, cut with tabs that fit into each
// other. It reads the state and never decides anything. Where a page sits follows js/layout.js and changes only
// when the slab is resized; after that only transform and opacity change.
import { STORY, PAGE } from "./copy.js";
import { layout, outline } from "./layout.js";
import { SETTLED } from "./model.js";
import { icon, node } from "./dom.js";

const SLICES = 32;
const EDGE = 2; // how far the pale sheet lies inside the edge of its page
const px = (n) => `${n}px`;
const clip = (points) => `polygon(${points.map(([x, y]) => `${x}px ${y}px`).join(",")})`;
/** The pages move apart by less the more of them there are. */
const gapFor = (n, most) => (n > 40 ? 2 : n > 12 ? 4 : n > 6 ? Math.min(most, 7) : most);

function cell(id, tag) {
  const got = node("i", "got"), done = node("i", "done"), status = node("span", "status");
  const face = node("div", "face"), sheet = node("div", "sheet", got, done, node("i", "rest"));
  const number = tag.number ?? String(id + 1);
  const words = node("div", "words", number && node("em", "", number), tag.name && node("b", "name", tag.name), status);
  const el = node("div", "cell", node("div", "page", face, sheet, words, icon("cross", "bad")));
  el.dataset.state = "planned";
  return { el, face, sheet, got, done, status };
}

function wallet() {
  const [out, get] = STORY.rule.picture;
  const side = (name, label, amount, more) => node("div", name, node("p", "", label), node("p", "amount", node("b", "", amount), more && node("span", "", more)));
  return node("div", "gate", side("takes", out.label, out.amount), node("div", "arrive", side("gets", get.label, get.amount, get.more)), icon("down", "flow"));
}

/** `earlier`: what a piece kept from an earlier check says. Without it, it says how many steps were checked. */
export function createStage(root, { earlier, checked = PAGE.checked, rowsBelow = 0 } = {}) {
  let cells = [], sizes = [];
  const pages = node("div", "pages"), keys = node("div", "keys"), hallmark = node("p", "hallmark"), twin = node("div", "twin row live"), tag = node("p", "recording");
  const block = node("div", "block", node("div", "bed"), pages, node("div", "seamless"), keys, hallmark);
  const captions = STORY.twins.map((text, i) => node("p", `caption ${i ? "theirs" : "ours"}`, text));

  /** Puts every page where the layout says, for the slab's size right now. */
  function place() {
    const width = root.clientWidth, height = root.clientHeight;
    if (!cells.length || !width || !height) return;
    const style = getComputedStyle(root), most = parseFloat(style.getPropertyValue("--gap")) || 10;
    const plan = layout(sizes, width, height, { tab: parseFloat(style.getPropertyValue("--tab")) || 8, half: parseFloat(style.getPropertyValue("--a")) || 13, column: width <= rowsBelow });
    // Rows stand close: opened far apart, the first and last would reach into the words around the slab.
    block.style.setProperty("--gap", px(width <= rowsBelow ? 2 : gapFor(cells.length, most)));
    root.dataset.room = plan.room;
    plan.cells.forEach((at, id) => {
      const { el, face, sheet } = cells[id];
      Object.assign(el.style, { left: px(at.x), top: px(at.y), width: px(at.w), height: px(at.h) });
      el.style.setProperty("--dx", at.dx);
      el.style.setProperty("--dy", at.dy);
      el.style.setProperty("--right", px(at.right === null ? 0 : plan.tab)); // room for the tabs, only where the page has one
      el.style.setProperty("--down", px(at.down.length ? plan.tab : 0));
      face.style.clipPath = clip(outline(at, plan));
      sheet.style.clipPath = clip(outline(at, plan, EDGE));
    });
    // A tab that has locked two pages: the tab itself turns dark, out of its seam. It shows on the solid block only.
    keys.replaceChildren(...plan.keys.map(({ way, x, y }, i) => {
      const long = px(plan.half * 2), short = px(plan.tab + 1), key = node("i", `key ${way}`);
      Object.assign(key.style, way === "across" ? { left: px(x - 1), top: px(y - plan.half), width: short, height: long } : { left: px(x - plan.half), top: px(y - 1), width: long, height: short });
      key.style.setProperty("--i", Math.min(i, 24));
      return key;
    }));
  }
  new ResizeObserver(() => requestAnimationFrame(() => place())).observe(root);

  function drawTwin(of) {
    twin.replaceChildren(...Array.from({ length: of }, (_, i) => {
      const slice = node("i", "");
      slice.style.setProperty("--i", i);
      return slice;
    }));
  }

  function draw(part, failure) {
    const { el, done, status } = cells[part.id];
    const counting = part.state === "checking" && part.step === "checking";
    // Arrived and being checked are two things: a page turns pale when it is here and fills only while it is checked.
    const look = part.state === "checking" ? (counting ? "counting" : "loaded") : part.state;
    if (el.dataset.state !== look) {
      el.dataset.state = look;
      delete el.dataset.fail;
      if (!counting) done.style.transform = "";
      if (part.state === "failed") el.dataset.fail = failure.kind;
    }
    if (counting) done.style.transform = `scaleY(${part.done / part.total})`;
    const text = counting ? PAGE.counting(part.done, part.total) : part.state === "remembered" && earlier ? earlier : SETTLED.has(part.state) ? checked(part.checks) : part.state === "failed" ? "" : look === "planned" ? PAGE.waiting(part.checks) : PAGE[look];
    if (status.textContent !== text) status.textContent = text;
  }

  const set = (name, on) => root.toggleAttribute(`data-${name}`, on);
  const clearRun = () => { for (const name of ["open", "closed", "proved", "other", "unfit", "read", "match", "locked"]) set(name, false); };

  return {
    /** The whole block at rest, made of `parts`. `names[id]` is what page `id` holds, where the page knows it. */
    rest(parts, { mark, names = [], tags, picture, hallmark: line } = {}) {
      clearRun();
      root.dataset.view = "rest";
      sizes = parts.map((part) => part.bytes);
      cells = parts.map((_, id) => cell(id, tags?.[id] ?? { name: names[id] }));
      cells.forEach(({ status }, id) => { status.textContent = PAGE.waiting(parts[id].checks); });
      pages.replaceChildren(...cells.map((c) => c.el));
      hallmark.textContent = line ?? STORY.hallmark(parts.length, parts.reduce((sum, p) => sum + p.checks, 0));
      tag.textContent = mark ?? "";
      drawTwin(SLICES);
      block.querySelector(".gate")?.remove();
      block.append(picture ?? wallet());
      root.replaceChildren(twin, block, node("div", "hold"), ...captions, ...(mark ? [tag] : []));
      place();
    },
    rule() { root.dataset.view = "rule"; },
    /** A run begins: the seams open. On a second run the pages are already apart. */
    begin() {
      root.dataset.view = "run";
      clearRun();
      set("open", true);
    },
    update(state, event) {
      if (event.type === "planned") for (const part of state.parts) draw(part, state.failure);
      const part = state.parts[event.id];
      if (part) {
        draw(part, state.failure);
        if (part.state === "failed") cells[part.id].el.querySelector(".bad").replaceWith(icon(state.failure.kind === "refused" ? "cross" : "question", "bad"));
      }
      if (event.type === "joined") set("closed", true);
      if (event.type === "failed" && event.stage === "join") {
        set("unfit", true);
        for (const id of state.failure.ids) cells[id].el.dataset.fail = "refused";
      }
    },
    /** Only a proved run becomes the solid block with its tabs locked. */
    finish({ proof }) {
      set("proved", proof === "proved");
      set("other", proof === "other");
      if (proof !== "proved" && proof !== "other") set("closed", false);
    },
    /** The block steps aside for its twin from the chain. They become one only when every slice is the same. */
    solana(chain, event) {
      root.dataset.view = "solana";
      if (!event) { drawTwin(SLICES); for (const name of ["read", "match", "locked"]) set(name, false); return; }
      if (event.type === "chain.read") {
        if (event.of !== twin.children.length) drawTwin(event.of);
        set("read", true);
      }
      if (event.type === "chain.compared") twin.children[event.slice].dataset.same = String(event.same);
      if (event.type === "result") {
        const { keyKnown, authority } = chain.chain;
        const same = chain.result.chain === "same";
        set("match", same);
        set("locked", same && keyKnown && authority === null); // the frame stands for the key read from the chain, nothing else
      }
    },
    label(text) { root.setAttribute("aria-label", text); },
    /** The pieces on screen, in order. */
    cells: () => cells.map((c) => c.el),
  };
}
