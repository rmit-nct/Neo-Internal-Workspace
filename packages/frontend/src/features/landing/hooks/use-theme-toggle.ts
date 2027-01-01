"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";
import { motionAllowed } from "../effects/kit";

const never = () => () => {};

/** `isDark` is false until the browser has answered, so the server's HTML and the first render agree. */
export function useThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const isDark = mounted && resolvedTheme === "dark";

  /** The new colours open as a circle around the button (or the place where the button is). */
  function toggle(button?: Element) {
    const next = isDark ? "light" : "dark";
    if (!document.startViewTransition || !motionAllowed()) return setTheme(next);
    const box = button?.getBoundingClientRect();
    const x = box?.width ? box.left + Math.min(24, box.width / 2) : innerWidth - 80;
    const y = box?.width ? box.top + box.height / 2 : 30;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const page = document.documentElement;
    const transition = document.startViewTransition(() => {
      flushSync(() => setTheme(next));
      page.classList.toggle("dark", next === "dark"); // next-themes does it a moment later, after the picture is taken
    });
    transition.ready.then(
      () =>
        page.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 850, easing: "cubic-bezier(0.16, 1, 0.3, 1)", pseudoElement: "::view-transition-new(root)" },
        ),
      () => {},
    );
  }
  return { isDark, toggle };
}
