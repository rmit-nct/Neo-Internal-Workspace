import { loadMotion, SPRING } from "../lib/motion";
import type { Scope } from "./kit";

/** The arrow of a button or text link steps forward under the pointer. */
export function startIconNudge(scope: Scope, root: HTMLElement) {
  loadMotion().then((motion) => {
    if (!motion || scope.ended) return;
    root.classList.add("has-motion"); // Motion moves the panels from here on, not CSS
    scope.add(() => root.classList.remove("has-motion"));
    scope.add(
      motion.hover(root.querySelectorAll(".btn, .text-link"), (el) => {
        const icon = el.querySelector(".icon");
        if (!icon) return;
        motion.animate(icon, { x: 5 }, SPRING);
        return () => motion.animate(icon, { x: 0 }, SPRING);
      }),
    );
  });
}
