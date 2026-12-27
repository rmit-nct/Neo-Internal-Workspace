"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Asks before unsaved changes are lost. Closing or reloading the tab shows the browser's own question (a page may
 * not write that one). A link inside the app is stopped, and `target` tells the page to open its own dialog.
 * The browser's Back button inside the app cannot be stopped reliably, so it is not covered.
 */
export function useUnsavedWarning(unsaved: boolean) {
  const router = useRouter();
  const [target, setTarget] = useState<string | null>(null);
  const pressedLink = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (!unsaved) return;

    const onClose = (event: BeforeUnloadEvent) => event.preventDefault();

    function onClick(event: MouseEvent) {
      const newTab = event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (newTab || !link || link.target === "_blank") return;
      const samePage = link.origin === window.location.origin && link.pathname === window.location.pathname;
      if (samePage || link.origin !== window.location.origin) return; // another site: onClose asks
      event.preventDefault();
      event.stopPropagation(); // before Next's own link handler sees the click
      pressedLink.current = link;
      setTarget(link.pathname + link.search + link.hash);
    }

    window.addEventListener("beforeunload", onClose);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onClose);
      window.removeEventListener("click", onClick, true);
    };
  }, [unsaved]);

  return {
    asking: target !== null,
    stay: () => setTarget(null),
    /** After the dialog closed: keyboard focus goes back to the link that was pressed. */
    returnFocus: (event: Event) => {
      event.preventDefault();
      pressedLink.current?.focus();
    },
    leave: () => {
      if (target) router.push(target);
      setTarget(null);
    },
  };
}
