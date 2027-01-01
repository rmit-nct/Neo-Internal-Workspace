"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { AnimationOptions, DOMKeyframesDefinition } from "motion";
import { play } from "../lib/motion";

type Move = { keyframes: DOMKeyframesDefinition; options?: AnimationOptions };

/**
 * Springs a panel in when it opens. With `exit`, the panel stays until it has played.
 * Returns whether the panel is to be shown.
 */
export function useOpenMotion(panel: RefObject<HTMLElement | null>, open: boolean, enter: Move, exit?: Move) {
  const [shown, setShown] = useState(open);
  const last = useRef({ open, turn: 0 });
  const moves = useRef({ enter, exit });
  if (open && !shown) setShown(true);

  useLayoutEffect(() => {
    if (last.current.open === open) return;
    const turn = last.current.turn + 1;
    last.current = { open, turn };
    const el = panel.current;
    const move = open ? moves.current.enter : moves.current.exit;
    if (!move) return setShown(open);
    play(el, move.keyframes, move.options).then(() => {
      if (last.current.turn !== turn) return; // opened or closed again meanwhile
      if (!open) setShown(false);
      el?.removeAttribute("style");
    });
  }, [open, panel]);
  return exit ? shown : open;
}
