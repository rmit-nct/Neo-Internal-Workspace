"use client";

import { useTranslations } from "next-intl";
import type { SectionName } from "../models/settings-form";

const names = ["registration", "results", "links", "milestones", "meeting", "retention"] as const;

/** Jumps to a section, from 1024px up. It also says which sections still have to be saved. */
export function SectionList({ unsaved }: { unsaved: SectionName[] }) {
  const t = useTranslations("admin.settings");
  return (
    <nav aria-label={t("sectionList")} className="sticky top-24 hidden self-start lg:block">
      <ul className="flex flex-col gap-1">
        {names.map((name) => (
          <li key={name}>
            <a
              href={`#${name}`}
              className="flex min-h-10 flex-col justify-center rounded-control px-3 py-1.5 font-medium transition-colors duration-(--duration-fast) ease-standard hover:bg-accent"
            >
              {t(`sections.${name}.title`)}
              {name !== "retention" && unsaved.includes(name) && <span className="text-sm font-normal">{t("notSaved")}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
