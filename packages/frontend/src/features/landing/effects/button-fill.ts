import { $$, type Scope } from "./kit";

const SIDES = [["0%", "50%", "0", "1"], ["100%", "50%", "0", "1"], ["50%", "0%", "1", "0"], ["50%", "100%", "1", "0"]];

/** The colour of a button flows in from the side where the pointer enters and out where it leaves. */
export function startButtonFill(scope: Scope, root: HTMLElement) {
  if (!matchMedia("(hover: hover)").matches) return;
  for (const button of $$(".btn", root)) {
    const aim = (event: PointerEvent) => {
      const box = button.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
      const gaps = [x, 1 - x, y, 1 - y], side = SIDES[gaps.indexOf(Math.min(...gaps))];
      ["--ox", "--oy", "--rx", "--ry"].forEach((name, i) => button.style.setProperty(name, side[i]));
    };
    scope.on(button, "pointerenter", aim);
    scope.on(button, "pointerleave", aim);
  }
}
