"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useOpenMotion } from "../hooks/use-open-motion";
import { CaretDownIcon, DoorOpenIcon, EnvelopeSimpleIcon, FileTextIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react/dist/ssr";

const PANEL_IN = { keyframes: { opacity: [0, 1], scale: [0.92, 1], y: [-6, 0] } };
const PANEL_OUT = { keyframes: { opacity: [1, 0], scale: [1, 0.96], y: [0, -4] }, options: { duration: 0.16, ease: "easeIn" as const } };

/** "Applications are open": a button that opens three short facts about the process. */
export function StatusPill() {
  const t = useTranslations("landing");
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const shown = useOpenMotion(panel, open, PANEL_IN, PANEL_OUT);
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => !wrap.current?.contains(event.target as Node) && setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="pill-wrap when-open" data-in ref={wrap}>
      <button
        className="pill"
        type="button"
        id="pill-btn"
        ref={button}
        aria-expanded={open}
        aria-controls="pill-panel"
        onClick={() => setOpen(!open)}
      >
        <i className="ph ph-door-open icon" aria-hidden="true">
          <DoorOpenIcon />
        </i>
        <span>{t("hero.open")}</span>
        <i className="ph ph-caret-down icon pill-caret" aria-hidden="true">
          <CaretDownIcon />
        </i>
      </button>
      <div ref={panel} className={shown ? "pill-panel is-open" : "pill-panel"} id="pill-panel" role="region" aria-labelledby="pill-btn">
        <ul>
          <li>
            <i className="ph ph-paper-plane-tilt icon" aria-hidden="true">
              <PaperPlaneTiltIcon />
            </i>
            <span>{t("how.s1P")}</span>
          </li>
          <li>
            <i className="ph ph-file-text icon" aria-hidden="true">
              <FileTextIcon />
            </i>
            <span>{t("how.s2P")}</span>
          </li>
          <li>
            <i className="ph ph-envelope-simple icon" aria-hidden="true">
              <EnvelopeSimpleIcon />
            </i>
            <span>{t("how.note")}</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
