/** Small tools shared by the landing page's effects. Nothing here needs an animation library. */

export const $$ = <T extends Element = HTMLElement>(selector: string, inside: ParentNode = document) => [
  ...inside.querySelectorAll<T>(selector),
];
export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const rand = (low: number, high: number) => low + Math.random() * (high - low);
export const motionAllowed = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
export const finePointer = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
export const landingRoot = () => document.querySelector<HTMLElement>(".landing[data-page='home']");
export const cssValue = (root: Element, name: string) => getComputedStyle(root).getPropertyValue(name).trim();
export const headerHeight = (root: Element) => parseFloat(cssValue(root, "--header-h")) || 68;

/** Collects everything an effect starts, so that leaving the page ends all of it. */
export class Scope {
  private ends: (() => void)[] = [];
  ended = false;
  add(end: () => void) {
    this.ends.push(end);
  }
  on<E extends Event>(target: EventTarget, type: string, run: (event: E) => void, options?: AddEventListenerOptions) {
    target.addEventListener(type, run as EventListener, options);
    this.add(() => target.removeEventListener(type, run as EventListener, options));
  }
  stop() {
    this.ended = true;
    for (const end of this.ends.splice(0).reverse()) end();
  }
}

/** Starts effects one by one: one that fails is reported and the others still run. */
export function startAll<Args extends unknown[]>(effects: ((...args: Args) => void)[], ...args: Args) {
  for (const effect of effects) {
    try {
      effect(...args);
    } catch (error) {
      console.warn("A landing page effect did not start", error);
    }
  }
}

/** Calls `draw` every frame while `element` is on screen, or until `draw` returns false. `wake` starts it again. */
export function frameLoop(scope: Scope, element: Element | null, draw: (now: number, seconds: number) => boolean | void) {
  let frame = 0;
  let last = 0;
  let visible = !element;
  const step = (now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame = draw(now, seconds) === false || !visible ? 0 : requestAnimationFrame(step);
  };
  const wake = () => {
    if (frame || !visible) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  if (element) {
    const observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) wake();
    });
    observer.observe(element);
    scope.add(() => observer.disconnect());
  } else wake();
  scope.add(() => {
    visible = false;
    cancelAnimationFrame(frame);
    frame = 0;
  });
  return wake;
}

/** Sizes a canvas for the screen's pixel density and returns its size in CSS pixels. */
export function fitToWindow(canvas: HTMLCanvasElement) {
  const density = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * density;
  canvas.height = innerHeight * density;
  return { width: innerWidth, height: innerHeight, density };
}

export type Pointer = { x: number; y: number; down: boolean; seen: boolean };

/** Where the pointer is, in window coordinates. Far away when it has left the window. */
export function trackPointer(scope: Scope): Pointer {
  const pointer = { x: -9999, y: -9999, down: false, seen: false };
  const move = (event: PointerEvent) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  };
  const passive = { passive: true };
  scope.on<PointerEvent>(window, "pointermove", (event) => { move(event); pointer.seen = true; }, passive);
  scope.on<PointerEvent>(window, "pointerdown", (event) => { move(event); pointer.down = true; }, passive);
  scope.on(window, "pointerup", () => { pointer.down = false; }, passive);
  scope.on(window, "pointercancel", () => { pointer.down = false; }, passive);
  scope.on(document.documentElement, "mouseleave", () => { pointer.x = pointer.y = -9999; });
  return pointer;
}

/** Runs `change` when the theme class on <html> changes. */
export function onThemeChange(scope: Scope, change: () => void) {
  const isDark = () => document.documentElement.classList.contains("dark");
  let dark = isDark();
  const observer = new MutationObserver(() => {
    if (dark === isDark()) return; // Lenis writes classes there too
    dark = isDark();
    change();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  scope.add(() => observer.disconnect());
}
