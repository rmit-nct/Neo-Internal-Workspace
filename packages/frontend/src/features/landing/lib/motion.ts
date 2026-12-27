import type { AnimationOptions, DOMKeyframesDefinition } from "motion";

type Motion = typeof import("motion");
let library: Motion | null = null;
let asked: Promise<Motion | null> | null = null;

export const SPRING: AnimationOptions = { type: "spring", duration: 0.5, bounce: 0.2 };

/** Downloads Motion once. Without it, the CSS transitions of the page do the same job more simply. */
export function loadMotion() {
  asked ??= import("motion").then(
    (loaded) => {
      library = loaded;
      return loaded;
    },
    () => (asked = null),
  );
  return asked;
}

/** Plays one change of state and then removes the styles it left, so CSS is in charge again. */
export async function play(el: HTMLElement | null, keyframes: DOMKeyframesDefinition, options = SPRING) {
  if (!library || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  await library.animate(el, keyframes, options).finished.catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 60)); // Motion writes its last values just after it reports the end
}
