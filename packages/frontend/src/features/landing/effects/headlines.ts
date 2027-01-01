import { gsap } from "./gsap";
import { $$, type Scope } from "./kit";

type Headline = { el: HTMLElement; text: string; shown: boolean; tween: gsap.core.Tween | null };
export type Headlines = { rebuild: () => void; playIntro: () => void };

/**
 * Headlines rise line by line out of a mask, tied to the scroll. Words are never cut into letters, so Vietnamese accents
 * stay in place. Screen readers get the whole sentence from a hidden copy.
 */
export function startHeadlines(scope: Scope, root: HTMLElement, intro: boolean): Headlines {
  const items: Headline[] = $$("[data-split]", root).map((el) => ({
    el,
    text: el.textContent ?? "",
    shown: !intro && el.id === "hero-title",
    tween: null,
  }));
  const forget = (item: Headline) => {
    item.tween?.scrollTrigger?.kill();
    item.tween?.kill();
    item.tween = null;
  };
  const build = (item: Headline) => {
    const { el } = item;
    if (!el.querySelector(".lines")) item.text = el.textContent ?? ""; // new words from React
    forget(item);
    el.textContent = item.text;
    if (el.offsetParent === null) return; // hidden now, for example the other registration state
    const inner = splitIntoLines(el, item.text);
    if (item.shown) return;
    gsap.set(inner, { yPercent: 110 });
    if (el.id === "hero-title") return; // the opening plays this one
    const end = `clamp(${el.dataset.revealEnd || "top 45%"})`;
    item.tween = gsap.to(inner, { yPercent: 0, ease: "none", stagger: 0.3, scrollTrigger: { trigger: el, start: "top 95%", end, scrub: 0.7 } });
  };
  const rebuild = () => items.forEach(build);
  rebuild();
  scope.add(() => items.forEach((item) => {
    forget(item);
    if (item.el.querySelector(".lines")) item.el.textContent = item.text;
  }));
  return {
    rebuild,
    playIntro() {
      const title = items.find(({ el }) => el.id === "hero-title");
      if (!title) return;
      title.shown = true;
      gsap.to($$(".ln-in", title.el), { yPercent: 0, duration: 0.95, ease: "power4.out", stagger: 0.09, overwrite: true });
    },
  };
}

function span(className: string, text = "") {
  const node = document.createElement("span");
  node.className = className;
  node.textContent = text;
  return node;
}

function splitIntoLines(el: HTMLElement, text: string) {
  const words = text.trim().split(/ +/); // normal spaces only: a no-break space keeps "10 MB" together
  const appendWords = (parent: HTMLElement, list: string[], className: string) =>
    list.map((word, i) => {
      const node = span(className, word);
      parent.append(node, i < list.length - 1 ? " " : "");
      return node;
    });
  el.textContent = "";
  const lines: string[][] = [];
  let top = -Infinity;
  appendWords(el, words, "tw").forEach((node, i) => {
    if (node.offsetTop > top + 2) {
      lines.push([]);
      top = node.offsetTop;
    }
    lines[lines.length - 1].push(words[i]);
  });
  el.textContent = "";
  const visible = span("lines");
  visible.setAttribute("aria-hidden", "true");
  const wordClass = /^H[1-3]$/.test(el.tagName) ? "tw hd" : "tw";
  const inner = lines.map((line) => {
    const mask = span("ln"), row = span("ln-in");
    appendWords(row, line, wordClass);
    mask.append(row);
    visible.append(mask);
    return row;
  });
  el.append(span("sr", text), visible);
  return inner;
}
