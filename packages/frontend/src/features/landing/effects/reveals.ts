import { gsap, ScrollTrigger, WIDE } from "./gsap";
import type { Headlines } from "./headlines";
import { $$, headerHeight, type Scope } from "./kit";

/** The first seconds: status, headline, text, actions, and the logo. Skipped when the page was already readable. */
export function playOpening(headlines: Headlines) {
  gsap
    .timeline({ defaults: { ease: "power3.out" } })
    .from(".hero .pill-wrap, .hero .pill", { y: 14, opacity: 0, duration: 0.6 })
    .add(() => headlines.playIntro(), 0.15)
    .from(".hero-sub, .hero-closed-note", { y: 20, opacity: 0, duration: 0.7 }, 0.55)
    .from(".hero-actions", { y: 16, opacity: 0, duration: 0.6 }, 0.7)
    .from(".stage-intro", { opacity: 0, scale: 0.9, duration: 1.1 }, 0.2);
}

/** The reading progress line, and the hero that fades while it scrolls away. */
export function startHeroAndProgress(root: HTMLElement) {
  const page = document.documentElement;
  gsap.to(".progress", { scaleX: 1, ease: "none", scrollTrigger: { trigger: page, start: "top top", end: "bottom bottom", scrub: true } });
  const top = headerHeight(root);
  gsap.to(".hero-inner", {
    scale: 0.96, opacity: 0, ease: "none",
    scrollTrigger: { trigger: ".hero-wrap", start: `top top+=${top}`, end: `bottom top+=${top}`, scrub: 0.8, invalidateOnRefresh: true },
  });
}

// What rises, the element whose scroll position drives it, and how far it travels.
const GROUPS: [targets: string, trigger: string, distance: number][] = [
  [".section-head p", ".section-head", 18],
  [".strips > .strip", ".strips", 70],
  [".ticket-stub, .ticket-main > li", ".ticket", 44],
  [".signin-card, .features > li", ".console", 44],
  [".manifesto > :not(.manifesto-text)", ".manifesto", 30],
  [".faq-q", ".faq-list", 26],
  [".closing", ".closing", 50],
];

/** Tied to the scroll position, not to time: a fast flick cannot skip or half-play a reveal. */
export function startReveals(root: HTMLElement) {
  const reveal = (targets: string, trigger: string, distance: number) => {
    for (const box of $$(trigger, root)) {
      const elements = box.matches(targets) ? [box] : $$(targets, root).filter((el) => box.contains(el));
      if (!elements.length) continue;
      gsap.from(elements, { y: distance, opacity: 0, ease: "none", stagger: 0.25, scrollTrigger: { trigger: box, start: "top 92%", end: "clamp(top 30%)", scrub: 0.8 } });
    }
  };
  for (const group of GROUPS) reveal(...group);
  gsap.matchMedia().add("(max-width: 860px)", () => reveal(".sem-grid > .sem-tile", ".sem-grid", 60)); // wide windows: semester.ts
}

export function startKeyNumbers(scope: Scope, root: HTMLElement) {
  const numbers = $$("[data-count]", root);
  if (!numbers.length) return;
  gsap.from($$(".stats-grid li", root), { y: 44, opacity: 0, ease: "none", stagger: 0.18, scrollTrigger: { trigger: ".stats-grid", start: "top 92%", end: "top 55%", scrub: 0.8 } });
  const count = () => numbers.forEach((el, i) => {
    const now = { value: 0 };
    gsap.to(now, { value: Number(el.dataset.count), duration: 1.6, delay: i * 0.12, ease: "power3.out", onUpdate: () => { el.textContent = String(Math.round(now.value)); } });
  });
  ScrollTrigger.create({ trigger: ".stats-grid", start: "top 80%", once: true, onEnter: count });
  scope.add(() => numbers.forEach((el) => { el.textContent = el.dataset.count ?? ""; }));
}

/** The photos behind the departments drift, and the letters of the big name at the end come up one after another. */
export function startPhotosAndName(root: HTMLElement) {
  for (const photo of $$(".strip-photo img", root))
    gsap.fromTo(photo, { yPercent: -6, scale: 1.2 }, { yPercent: 6, scale: 1.2, ease: "none", scrollTrigger: { trigger: ".strips", start: "top bottom", end: "bottom top", scrub: true } });
  const letters = $$("#wordmark span:not(.sp)", root);
  if (letters.length) gsap.from(letters, { yPercent: 110, opacity: 0, ease: "none", stagger: 0.05, scrollTrigger: { trigger: "#wordmark", start: "top 105%", end: "bottom bottom", scrub: 0.7 } });
}
