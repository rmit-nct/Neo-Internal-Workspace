import { gsap } from "./gsap";
import { $$, type Scope } from "./kit";

const TEXTS = "h1, h2, h3, p, span, b, small, a, button";
const SKIP = ".lines, .marquee, [data-no-fx], [data-count], .sem-count, .sem-no, .sr, .tw, [aria-hidden='true']";
const words = (el: HTMLElement) => el.querySelector(":scope > .sr")?.textContent ?? el.textContent ?? "";

/** After a language change: short labels shuffle into the new words, longer texts fade in. Only what is on screen. */
export function startLanguageChange(scope: Scope, root: HTMLElement) {
  let before = new Map<HTMLElement, string>();
  const remember = () => {
    before = new Map(
      $$(TEXTS, root)
        .filter((el) => (!el.children.length || el.matches("[data-split]") || el.querySelector(":scope > .tw")) && !el.closest(SKIP))
        .map((el) => [el, words(el)]),
    );
  };
  remember();
  const running = new Map<HTMLElement, string>();
  const finish = (el: HTMLElement) => {
    const word = running.get(el);
    if (word === undefined) return;
    running.delete(el);
    el.textContent = word;
  };
  scope.add(() => [...running.keys()].forEach(finish));

  return {
    remember,
    /** Call after React has written the new words and before anything splits them. Returns the show to run at the end. */
    changed() {
      const visible = [...before].filter(([el, old]) => {
        const box = el.getBoundingClientRect();
        return el.isConnected && words(el) !== old && box.bottom > 0 && box.top < innerHeight && box.width > 0;
      });
      const short = visible.filter(([el]) => !el.children.length && !el.closest("main, footer") && words(el).length <= 34);
      const long = visible.filter((entry) => !short.includes(entry));
      return () => {
        for (const [el, old] of short) {
          running.set(el, words(el));
          const text = words(el);
          el.textContent = old;
          gsap.to(el, { duration: 0.75, scrambleText: { text, chars: "upperAndLowerCase", speed: 0.9, revealDelay: 0.08 }, ease: "none", overwrite: "auto", onComplete: () => finish(el) });
        }
        // The browser's own animation lies on top, so the scroll keeps control of the real opacity.
        for (const [el] of long) el.animate([{ opacity: 0 }, {}], { duration: 250, easing: "ease-out" });
      };
    },
  };
}
