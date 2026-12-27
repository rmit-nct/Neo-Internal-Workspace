"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { setLocale } from "@/shared/i18n/actions";
import type { Locale } from "@/shared/i18n/config";

/** The app's own language choice (a cookie), for the landing page's buttons. */
export function useLanguage() {
  const current = useLocale() as Locale;
  const router = useRouter();
  const [, startTransition] = useTransition();
  const choose = (locale: Locale) => {
    if (locale === current) return;
    startTransition(async () => {
      await setLocale(locale);
      router.refresh();
    });
  };
  return { current, choose };
}
