"use client";

import { useEffect, useRef } from "react";

/** A decorative clip: loads when it is near, plays while visible, never under reduced motion. Hidden until it plays. */
export function BackgroundVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return video.pause();
        if (!video.src) video.src = src;
        video.play().then(
          () => video.classList.add("is-ready"),
          () => {},
        ); // blocked or missing: the colour behind it stays
      },
      { rootMargin: "240px" },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [src]);
  return <video ref={ref} className="bg-video" muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />;
}
