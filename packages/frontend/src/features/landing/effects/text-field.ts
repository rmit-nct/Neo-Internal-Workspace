import { gsap } from "./gsap";
import { $$, clamp, cssValue, finePointer, type Pointer, type Scope } from "./kit";

const REACH = 190; // the same as the dot grid
const SKIP =
  "a, button, .btn, .sr, [data-split], .when-closed, [aria-hidden='true'], .marquee, [data-count], .kbd, [data-no-fx], svg, .tw";

type Word = { el: HTMLElement; y: number; k: number; s: number; head: boolean; on: boolean };
type Block = { el: HTMLElement; words: Word[]; live: boolean };

/** Lines of text part around the pointer. Text becomes words, never letters, and reads and copies as before. */
export function startTextField(scope: Scope, root: HTMLElement, pointer: Pointer) {
  if (!finePointer()) return () => {};
  const known = new WeakMap<HTMLElement, Word>();
  const wrapped = new Set<HTMLElement>();
  let blocks: Block[] = [], awake = true;

  const collect = () => {
    for (const el of $$("main *, footer *", root)) if (!el.children.length && !el.closest(SKIP) && wrapWords(el)) wrapped.add(el);
    const colourOf = readableColour(root);
    const groups = new Map<HTMLElement, Block>();
    for (const el of $$(".tw", root)) {
      const parent = el.parentElement!;
      const word = known.get(el) ?? { el, y: 0, k: 0, s: 1, head: el.classList.contains("hd"), on: false };
      known.set(el, word);
      const block = groups.get(parent) ?? { el: parent, words: [], live: false };
      block.words.push(word);
      groups.set(parent, block);
    }
    blocks = [...groups.values()];
    const colours = blocks.map(({ el }) => colourOf(el)); // read everything, then write
    blocks.forEach(({ el }, i) => el.style.setProperty("--field", colours[i]));
    awake = true;
  };

  const tick = (_time: number, delta: number) => {
    if (!awake) return;
    const { x: px, y: py } = pointer, ease = 1 - Math.exp(-Math.min(50, delta) / 70);
    let any = false;
    for (const block of blocks) {
      const box = block.el.getBoundingClientRect();
      if (box.width < 1) continue;
      const near = px > box.left - REACH && px < box.right + REACH && py > box.top - REACH && py < box.bottom + REACH;
      if (!near && !block.live) continue;
      const places = near ? block.words.map(({ el }) => el.getBoundingClientRect()) : [];
      block.live = false;
      block.words.forEach((word, i) => {
        let y = 0, k = 0, s = 1;
        if (near && places[i].width) {
          const place = places[i], dx = place.left + place.width / 2 - px, dy = place.top + place.height / 2 - word.y - py;
          const distance = Math.hypot(dx, dy);
          if (distance < REACH) {
            k = 1 - distance / REACH;
            y = (dy / (Math.abs(dy) + 16)) * k * k * (word.head ? 9 : 7);
            s = 1 + k * k * (word.head ? 0.05 : 0.035);
            const most = Math.min(6, place.height * 0.1);
            if (word.head) y = clamp(y, -most, most); // headline lines sit in a clipped box
          }
        }
        word.y += (y - word.y) * ease;
        word.k += (k - word.k) * ease;
        word.s += (s - word.s) * ease;
        if (Math.abs(word.y) + word.k + Math.abs(word.s - 1) * 10 < 0.02) {
          if (word.on) rest(word);
          return;
        }
        block.live = any = word.on = true;
        word.el.style.transform = `translate(0px, ${word.y.toFixed(2)}px) scale(${word.s.toFixed(3)})`;
        word.el.style.setProperty("--k", word.k.toFixed(3));
        word.el.classList.toggle("is-hot", word.k > 0.02);
      });
    }
    awake = any;
  };
  const wake = () => { awake = true; };
  scope.on(window, "pointermove", wake, { passive: true });
  scope.on(window, "scroll", wake, { passive: true });
  scope.on(document.documentElement, "mouseleave", wake);
  gsap.ticker.add(tick);
  scope.add(() => {
    gsap.ticker.remove(tick);
    for (const el of wrapped) if (el.querySelector(".tw")) el.textContent = el.textContent;
  });
  collect();
  return collect;
}

function rest(word: Word) {
  word.on = false;
  word.y = word.k = 0;
  word.s = 1;
  word.el.style.transform = "";
  word.el.style.removeProperty("--k");
  word.el.classList.remove("is-hot");
}

function wrapWords(el: HTMLElement) {
  const text = (el.textContent ?? "").replace(/[\n\r\t]+/g, " ").trim();
  // One text node only: React keeps its hold on texts that are made of several pieces.
  if (text.length < 3 || el.childNodes.length !== 1 || /flex|grid/.test(getComputedStyle(el).display)) return false;
  const className = el.closest("h1, h2, h3, h4") ? "tw hd" : "tw";
  const words = text.split(/ +/).flatMap((word, i) => {
    const node = document.createElement("span");
    node.className = className;
    node.textContent = word;
    return i ? [" ", node] : [node];
  });
  el.replaceChildren(...words);
  return true;
}

/** Words move toward light teal or the accent, but only where that colour reaches 4.5:1 on what is behind them. */
function readableColour(root: HTMLElement) {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const seen = new Map<string, number[]>();
  const rgba = (colour: string) => {
    let value = seen.get(colour);
    if (!value) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, 1, 1);
      seen.set(colour, (value = [...ctx.getImageData(0, 0, 1, 1).data]));
    }
    return value;
  };
  const light = (colour: number[]) => {
    const [r, g, b] = colour.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const behind = (el: Element | null): number[] => {
    for (let at = el; at; at = at.parentElement) {
      const colour = rgba(getComputedStyle(at).backgroundColor);
      if (colour[3] > 229) return colour;
    }
    return [255, 255, 255, 255];
  };
  const accent = cssValue(root, "--accent");
  return (el: HTMLElement) => {
    const own = getComputedStyle(el).color;
    const wanted = light(rgba(own)) > 0.4 ? "#8CC6D6" : accent;
    const a = light(rgba(wanted)) + 0.05, b = light(behind(el)) + 0.05;
    return Math.max(a, b) / Math.min(a, b) >= 4.5 ? wanted : own;
  };
}
