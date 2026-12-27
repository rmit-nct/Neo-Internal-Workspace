"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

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
  return { isDark, toggle: () => setTheme(isDark ? "light" : "dark") };
}
