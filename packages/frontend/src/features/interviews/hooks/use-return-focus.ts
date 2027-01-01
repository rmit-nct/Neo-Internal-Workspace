"use client";

import { useRef } from "react";

const isVisible = (element: HTMLElement) => element.isConnected && element.offsetParent !== null;

/**
 * Where keyboard focus goes when a panel or a dialog closes: the button that opened it, else the row of the slot, else
 * the page's title. Radix does this by itself only when the button is its own trigger.
 */
export function useReturnFocus(slotId?: string) {
  const opener = useRef<Element | null>(null);
  return {
    onOpenAutoFocus: () => {
      opener.current ??= document.activeElement;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      const candidates = [opener.current, ...document.querySelectorAll(`[data-slot-id="${slotId}"]`), document.getElementById("interviews-title")];
      const target = candidates.find((element): element is HTMLElement => element instanceof HTMLElement && element !== document.body && isVisible(element));
      // When another panel is open now, focus stays inside it.
      const open = document.querySelector('[role="dialog"][data-state="open"]');
      if (!open || open.contains(target ?? null)) target?.focus();
    },
  };
}
