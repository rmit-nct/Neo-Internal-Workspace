"use client";

import { useEffect, useState } from "react";

/** The last section whose top has passed the middle of the window. */
export function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const update = () => {
      const passed = ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= innerHeight / 2);
      setActive(passed.at(-1) ?? ids[0]);
    };
    const observer = new IntersectionObserver(update, { rootMargin: "-50% 0px -50% 0px" });
    document.querySelectorAll(".landing section").forEach((section) => observer.observe(section));
    update();
    return () => observer.disconnect();
  }, [ids]);
  return active;
}
