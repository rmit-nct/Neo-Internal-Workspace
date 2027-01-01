"use client";

import { useEffect, useRef } from "react";
import { play } from "../../lib/motion";

/** One bubble for every element with `data-tooltip`. It repeats the element's name, so screen readers skip it. */
export function Tooltip() {
  const bubble = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = bubble.current;
    if (!tip) return;
    let target: Element | null = null, timer: ReturnType<typeof setTimeout>, closedAt = 0;
    const show = (el: HTMLElement) => {
      target = el;
      tip.textContent = el.dataset.tooltip ?? "";
      const side = place(tip, el);
      tip.classList.add("is-open");
      const from = side === "left" ? { x: [6, 0] } : { y: [side === "bottom" ? -4 : 4, 0] };
      play(tip, { opacity: [0, 1], ...from }, { duration: 0.2, ease: [0.16, 1, 0.3, 1] });
    };
    const hide = () => {
      clearTimeout(timer);
      if (target) closedAt = performance.now();
      target = null;
      tip.classList.remove("is-open");
    };
    const find = (event: Event) => (event.target as Element).closest?.<HTMLElement>("[data-tooltip]");
    const listen = new AbortController();
    const on = <K extends keyof DocumentEventMap>(type: K, run: (event: DocumentEventMap[K]) => void) =>
      document.addEventListener(type, run, { signal: listen.signal, passive: true });
    on("pointerover", (event) => {
      const el = find(event);
      if (event.pointerType === "touch" || !el || el === target) return;
      hide();
      // Right after one tooltip the next opens at once, otherwise a pause avoids flicker while crossing the bar.
      timer = setTimeout(() => show(el), performance.now() - closedAt < 500 ? 0 : 350);
    });
    on("pointerout", (event) => {
      const el = find(event);
      if (el && !el.contains(event.relatedTarget as Node | null)) hide();
    });
    on("focusin", (event) => {
      const el = find(event);
      if (!el?.matches(":focus-visible")) return;
      hide();
      show(el);
    });
    on("focusout", hide);
    on("pointerdown", hide);
    on("scroll", hide);
    on("keydown", (event) => event.key === "Escape" && hide());
    return () => {
      hide();
      listen.abort();
    };
  }, []);
  return <div className="tooltip" id="tooltip" aria-hidden="true" ref={bubble} />;
}

function place(tip: HTMLElement, el: HTMLElement) {
  tip.style.left = tip.style.top = "0px";
  const box = el.getBoundingClientRect(), width = tip.offsetWidth, height = tip.offsetHeight;
  if (el.dataset.tipSide === "left") {
    tip.style.left = `${Math.round(box.left - 12 - width)}px`;
    tip.style.top = `${Math.round(box.top + box.height / 2 - height / 2)}px`;
    return (tip.dataset.side = "left");
  }
  const middle = box.left + box.width / 2;
  const x = Math.max(8, Math.min(innerWidth - width - 8, middle - width / 2));
  const below = box.bottom + 10 + height < innerHeight - 8;
  tip.style.left = `${Math.round(x)}px`;
  tip.style.top = `${Math.round(below ? box.bottom + 10 : box.top - 10 - height)}px`;
  tip.style.setProperty("--arrow-x", `${Math.round(middle - x)}px`);
  return (tip.dataset.side = below ? "bottom" : "top");
}
