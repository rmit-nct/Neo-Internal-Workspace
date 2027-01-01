"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocale } from "next-intl";
import type { ScrollEffects } from "../effects/scroll-effects";
import { landingRoot, motionAllowed, Scope } from "../effects/kit";

/**
 * Starts the landing page's effects and ends all of them on the way out. The libraries are downloaded only here.
 * Until "motion-on" is set, CSS hides what the opening moves in, for three seconds at most (app.css), so the page is
 * readable even when a download fails.
 */
export function useLandingEffects(home: boolean, registration: string) {
  const locale = useLocale();
  const effects = useRef<ScrollEffects | null>(null);
  const shown = useRef({ locale, registration });

  useLayoutEffect(() => {
    const root = landingRoot();
    if (!home || !root) return;
    let scope = new Scope();
    const start = async () => {
      const own = (scope = new Scope());
      if (!motionAllowed()) return root.classList.add("motion-on");
      const canvasModule = import("../effects/canvas-effects");
      const scrollModule = import("../effects/scroll-effects");
      scrollModule.catch(() => {}); // awaited below
      try {
        const { startCanvasEffects } = await canvasModule;
        if (own.ended) return;
        const canvas = startCanvasEffects(own, root);
        const { startScrollEffects } = await scrollModule;
        if (own.ended) return;
        const title = root.querySelector("#hero-title");
        const intro = !root.classList.contains("motion-on") && !!title && getComputedStyle(title).opacity === "0" && scrollY < innerHeight / 2;
        root.classList.add("motion-on");
        effects.current = startScrollEffects(own, root, canvas, intro);
        if (intro) canvas.logo.assemble(); // together with the opening
      } catch (error) {
        console.warn("The landing page runs without its animations", error);
      }
      root.classList.add("motion-on");
    };
    const stop = () => {
      scope.stop();
      effects.current = null;
    };
    start();
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const restart = () => { stop(); start(); };
    calm.addEventListener("change", restart);
    return () => {
      calm.removeEventListener("change", restart);
      stop();
    };
  }, [home]);

  useEffect(() => {
    const before = shown.current;
    if (before.locale === locale && before.registration === registration) return;
    shown.current = { locale, registration };
    effects.current?.contentChanged(before.locale !== locale);
  }, [locale, registration]);
}
