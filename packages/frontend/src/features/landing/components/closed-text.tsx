"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatDate } from "@/shared/lib/format";
import { useRegistration } from "../hooks/use-registration";

const CLOSED = { pill: "hero.closed", note: "closed.note", closing: "closing.closed" } as const;

/** The "closed" words of the source, or the dates when registration opens later by itself. */
export function ClosedText({ part }: { part: keyof typeof CLOSED }) {
  const t = useTranslations();
  const locale = useLocale();
  const registration = useRegistration();
  if (registration?.phase !== "upcoming") return t(`landing.${CLOSED[part]}`);
  if (part !== "note") return t("apply.upcomingTitle");
  return t("apply.upcoming", { starts: formatDate(registration.starts, locale), ends: formatDate(registration.ends, locale) });
}
