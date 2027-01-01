"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The header is a full-width bar at the top and a floating bar after the first scroll. On the floating bar the logo
 * folds everything else away. The floating width is measured, because CSS cannot animate to "auto".
 */
export function useFloatingHeader(language: string) {
  const header = useRef<HTMLElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const [floating, setFloating] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setFloating(!entry.isIntersecting);
      if (entry.isIntersecting) setCollapsed(false);
    });
    if (sentinel.current) observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const measure = () => {
      const node = header.current;
      if (!node || innerWidth <= 960) return;
      const before = node.className;
      node.className = "header is-measuring is-floating";
      node.style.setProperty("--float-w", Math.ceil(node.querySelector(".bar")!.getBoundingClientRect().width) + "px");
      node.className = before;
    };
    let timer: ReturnType<typeof setTimeout>;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 150);
    };
    measure();
    document.fonts?.ready.then(measure);
    addEventListener("resize", later);
    return () => {
      clearTimeout(timer);
      removeEventListener("resize", later);
    };
  }, [language]);

  return { header, sentinel, floating, collapsed, setCollapsed };
}
