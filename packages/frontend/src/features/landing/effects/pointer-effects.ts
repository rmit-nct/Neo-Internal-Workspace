import type { CanvasEffects } from "./canvas-effects";
import { Draggable, gsap } from "./gsap";
import { $$, clamp, finePointer, type Scope } from "./kit";

const soft = { duration: 0.5, ease: "power3" };

/** Main buttons lean toward the pointer. */
export function startMagneticButtons(scope: Scope, root: HTMLElement) {
  if (!finePointer()) return;
  for (const button of $$("[data-magnetic]", root)) {
    const toX = gsap.quickTo(button, "x", soft), toY = gsap.quickTo(button, "y", soft);
    scope.on<PointerEvent>(button, "pointermove", (event) => {
      const box = button.getBoundingClientRect();
      toX((event.clientX - (box.left + box.width / 2)) * 0.28);
      toY((event.clientY - (box.top + box.height / 2)) * 0.35);
    });
    scope.on(button, "pointerleave", () => { toX(0); toY(0); });
  }
}

/** Cards tilt toward the pointer; the semester cards also get a light on their border. */
export function startCards(scope: Scope, root: HTMLElement) {
  if (!finePointer()) return;
  for (const card of $$(".sem-tile, .signin-card, .features > li, .ticket-main > li", root)) {
    if (getComputedStyle(card).position === "static") card.style.position = "relative";
    gsap.set(card, { transformPerspective: 900 });
    const tiltX = gsap.quickTo(card, "rotationX", soft), tiltY = gsap.quickTo(card, "rotationY", soft);
    const lit = card.matches(".sem-tile");
    scope.on<PointerEvent>(card, "pointermove", (event) => {
      const box = card.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
      tiltY((x / box.width - 0.5) * 14);
      tiltX((y / box.height - 0.5) * -14);
      if (!lit) return;
      card.style.setProperty("--mx", `${x}px`);
      card.style.setProperty("--my", `${y}px`);
    });
    scope.on(card, "pointerleave", () => { tiltX(0); tiltY(0); });
  }
}

/** The small dot that sits on the pointer. */
export function startCursorDot(scope: Scope, root: HTMLElement) {
  const dot = root.querySelector("#cursor-dot");
  if (!dot || !finePointer()) return;
  const fast = { duration: 0.08, ease: "none" };
  const toX = gsap.quickTo(dot, "x", fast), toY = gsap.quickTo(dot, "y", fast);
  scope.on<PointerEvent>(window, "pointermove", (event) => {
    toX(event.clientX);
    toY(event.clientY);
    dot.classList.add("is-on");
  }, { passive: true });
  scope.on(document.documentElement, "mouseleave", () => dot.classList.remove("is-on"));
}

/** The letters of the big name at the end rise toward the pointer. */
export function startNameLetters(scope: Scope, root: HTMLElement, { pointer }: CanvasEffects) {
  const name = root.querySelector("#wordmark");
  if (!name || !finePointer()) return;
  const letters = $$("span:not(.sp)", name).map((el) => ({ el, y: gsap.quickTo(el, "y", soft) }));
  let near = false;
  const tick = () => {
    const box = name.getBoundingClientRect(), { x, y } = pointer;
    const inside = y > box.top - 120 && y < box.bottom + 120 && x > box.left - 80 && x < box.right + 80;
    if (!inside && !near) return;
    near = inside;
    for (const letter of letters) {
      const own = letter.el.getBoundingClientRect();
      const force = near ? clamp(1 - Math.abs(x - (own.left + own.width / 2)) / 200, 0, 1) : 0;
      letter.y(-force * force * 34);
      letter.el.classList.toggle("is-hot", force > 0.6);
    }
  };
  gsap.ticker.add(tick);
  scope.add(() => gsap.ticker.remove(tick));
}

/** The logo in the last card can be picked up and thrown inside the card. */
export function startThrowableLogo(scope: Scope, root: HTMLElement, { sparkles }: CanvasEffects) {
  const tile = root.querySelector(".closing .logo-tile");
  if (!tile) return;
  const [drag] = Draggable.create(tile, {
    type: "x,y", bounds: ".closing", inertia: true, edgeResistance: 0.85,
    onPress(this: Draggable) { sparkles.ring(this.pointerX, this.pointerY); },
  });
  scope.add(() => drag.kill());
}

/** The words of the main menu shuffle into place under the pointer. Their width is held so the neighbours stand still. */
export function startMenuShuffle(scope: Scope, root: HTMLElement) {
  if (!finePointer()) return;
  for (const link of $$(".nav a", root)) {
    let word = "", running: gsap.core.Tween | null = null;
    const settle = () => {
      if (!running) return;
      running = null;
      link.textContent = word;
      link.removeAttribute("aria-label");
      link.style.width = link.style.whiteSpace = link.style.display = "";
    };
    scope.on(link, "pointerenter", () => {
      if (running) return;
      word = link.textContent ?? "";
      link.setAttribute("aria-label", word); // the shuffled letters are not for screen readers
      link.style.width = `${link.getBoundingClientRect().width}px`;
      link.style.whiteSpace = "nowrap";
      if (getComputedStyle(link).display === "inline") link.style.display = "inline-block";
      running = gsap.to(link, { duration: 0.5, scrambleText: { text: word, chars: "upperAndLowerCase", speed: 1, revealDelay: 0.05 }, ease: "none", onComplete: settle });
    });
    scope.add(() => { running?.kill(); settle(); });
  }
}
