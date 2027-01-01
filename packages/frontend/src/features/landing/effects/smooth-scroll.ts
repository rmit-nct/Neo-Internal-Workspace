import Lenis from "lenis";
import { gsap, ScrollTrigger } from "./gsap";
import type { Scope } from "./kit";

export type ScrollTo = (target: number | HTMLElement, seconds: number) => void;

/** Smooth wheel scrolling on GSAP's clock. Touch keeps the phone's own scrolling. In-page links glide and move the focus. */
export function startSmoothScroll(scope: Scope): ScrollTo {
  const lenis = new Lenis({ autoRaf: false, lerp: 0.11, smoothWheel: true });
  const tick = (time: number) => lenis.raf(time * 1000);
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  scope.add(() => {
    gsap.ticker.remove(tick);
    gsap.ticker.lagSmoothing(500, 33);
    lenis.destroy();
  });

  scope.on<MouseEvent>(document, "click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"], a[href^="/#"]');
    const id = link?.hash.slice(1);
    const target = id && document.getElementById(id);
    if (!link || !target) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    lenis.scrollTo(id === "top" ? 0 : target, { duration: 1.4 });
    if (!target.hasAttribute("tabindex") && !/^(A|BUTTON|INPUT)$/.test(target.tagName)) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });
  return (target, seconds) => lenis.scrollTo(target, { duration: seconds });
}
