import type { CanvasEffects } from "./canvas-effects";
import { gsap, ScrollTrigger } from "./gsap";
import { startHeadlines } from "./headlines";
import { startHowSteps } from "./how-steps";
import { onThemeChange, startAll, type Scope } from "./kit";
import { startLanguageChange } from "./language-change";
import { startMovingWords } from "./moving-words";
import { startCards, startCursorDot, startMagneticButtons, startMenuShuffle, startNameLetters, startThrowableLogo } from "./pointer-effects";
import { playOpening, startHeroAndProgress, startKeyNumbers, startPhotosAndName, startReveals } from "./reveals";
import { startSemester } from "./semester";
import { startSmoothScroll } from "./smooth-scroll";
import { startTextField } from "./text-field";

let asleep = false;

/** Everything that needs GSAP or Lenis. `intro` is false when the page was already readable before the libraries came. */
export function startScrollEffects(scope: Scope, root: HTMLElement, canvas: CanvasEffects, intro: boolean) {
  const context = gsap.context(() => {}, root);
  if (asleep) ScrollTrigger.enable();
  asleep = false;
  scope.add(() => {
    context.revert(); // ends every tween, pin and trigger made inside `context.add`
    ScrollTrigger.disable(); // and its own loop, which would run on in the other pages
    gsap.ticker.sleep();
    asleep = true;
  });
  const inside = <T>(run: () => T) => {
    let result!: T;
    context.add(() => { result = run(); });
    return result;
  };
  // The pins make the page longer. They are measured first, and what the visitor was reading stays where it was.
  const refresh = () => { ScrollTrigger.sort(); ScrollTrigger.refresh(); };

  const place = readingPlace(root);
  // Before the first trigger: ScrollTrigger keeps the page's scroll-behavior as it finds it, and "smooth" would fight Lenis.
  const scrollTo = startSmoothScroll(scope);
  const headlines = inside(() => startHeadlines(scope, root, intro));
  if (intro) inside(() => playOpening(headlines));
  inside(() =>
    startAll([
      () => startHeroAndProgress(root),
      () => startHowSteps(root, scrollTo),
      () => startReveals(root),
      () => startKeyNumbers(scope, root),
      () => startPhotosAndName(root),
      () => startSemester(root),
      () => startMovingWords(scope, root),
      () => startMagneticButtons(scope, root),
      () => startCards(scope, root),
      () => startCursorDot(scope, root),
      () => startNameLetters(scope, root, canvas),
      () => startThrowableLogo(scope, root, canvas),
      () => startMenuShuffle(scope, root),
    ]),
  );
  const collectWords = startTextField(scope, root, canvas.pointer);
  const language = startLanguageChange(scope, root);
  refresh();
  place.restore();

  const rebuild = () => {
    inside(headlines.rebuild);
    collectWords();
    refresh();
  };

  // New width: the lines break elsewhere. New height (an opened strip): the scroll positions moved.
  let width = innerWidth, height = root.offsetHeight, timer: ReturnType<typeof setTimeout>;
  const observer = new ResizeObserver(() => {
    const wider = Math.abs(innerWidth - width) >= 2, taller = Math.abs(root.offsetHeight - height) >= 2;
    if (!wider && !taller) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (Math.abs(innerWidth - width) >= 2) rebuild();
      else refresh();
      width = innerWidth;
      height = root.offsetHeight;
    }, 160);
  });
  observer.observe(root);
  scope.add(() => { clearTimeout(timer); observer.disconnect(); });
  if (document.fonts.status === "loading") document.fonts.ready.then(() => !scope.ended && rebuild());

  onThemeChange(scope, collectWords); // other colours, other contrast

  return {
    /** React wrote other words (language) or showed other parts (registration). */
    contentChanged(languageChanged: boolean) {
      const show = languageChanged ? language.changed() : () => {};
      const here = readingPlace(root);
      rebuild();
      here.restore();
      show();
      language.remember();
    },
  };
}
export type ScrollEffects = ReturnType<typeof startScrollEffects>;

/** Remembers which section is at the top of the window, or the one the address asks for, and brings it back there. */
function readingPlace(root: HTMLElement) {
  const sections = [...root.querySelectorAll<HTMLElement>("main section")];
  const asked = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  const near = asked && Math.abs(asked.getBoundingClientRect().top) < innerHeight / 2 ? asked : null;
  const section = near ?? sections.filter((el) => el.getBoundingClientRect().top <= innerHeight / 3).at(-1);
  const before = section?.getBoundingClientRect().top ?? 0;
  return {
    restore() {
      if (!section || scrollY < 2) return;
      const moved = section.getBoundingClientRect().top - before;
      if (Math.abs(moved) > 2) window.scrollTo({ top: scrollY + moved, behavior: "instant" });
    },
  };
}
