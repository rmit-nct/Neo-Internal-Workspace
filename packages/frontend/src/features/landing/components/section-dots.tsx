"use client";

import { useTranslations } from "next-intl";
import { useActiveSection } from "../hooks/use-active-section";
import { DOT_SECTIONS } from "../models/sections";

const IDS = DOT_SECTIONS.map(({ id }) => id);

export function SectionDots() {
  const t = useTranslations("landing");
  const active = useActiveSection(IDS);
  return (
    <nav className="dots" id="dots" aria-label={t("dots.label")}>
      {DOT_SECTIONS.map(({ id, label }) => (
        <a
          key={id}
          href={`#${id}`}
          data-tip-side="left"
          data-tooltip={t(label)}
          data-dot={id}
          className={active === id ? "is-active" : undefined}
          aria-current={active === id ? "true" : undefined}
        >
          <span className="sr-label sr">{t(label)}</span>
          <i />
        </a>
      ))}
    </nav>
  );
}
