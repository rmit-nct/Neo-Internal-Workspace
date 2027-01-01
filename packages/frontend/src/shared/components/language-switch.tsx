"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/shared/lib/utils";
import { localeNames, locales, type Locale } from "@/shared/i18n/config";
import { setLocale } from "@/shared/i18n/actions";

const short: Record<Locale, string> = { en: "EN", vi: "VI" };

// A two-button segmented switch (design source: the header of design/landing-page/index-v5.html).
// The short codes are what sighted people see; each button's accessible name is the language's own name.
// `compact`: on phones only the other language shows, as one button. The navigation bar needs the room.
export function LanguageSwitch({ className, compact = false }: { className?: string; compact?: boolean }) {
  const t = useTranslations("shell");
  const current = useLocale() as Locale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function choose(locale: Locale) {
    if (locale === current) return;
    startTransition(async () => {
      await setLocale(locale);
      router.refresh(); // same page, same address, same open record
    });
  }

  return (
    <div
      role="group"
      aria-label={t("language")}
      aria-busy={isPending || undefined}
      className={cn("inline-flex shrink-0 gap-0.5 rounded-control border border-input p-0.5", className)}
    >
      {locales.map((locale) => {
        const pressed = locale === current;
        return (
          <button
            key={locale}
            type="button"
            lang={locale}
            aria-pressed={pressed}
            aria-label={localeNames[locale]}
            title={localeNames[locale]}
            onClick={() => choose(locale)}
            className={cn(
              "inline-flex h-8 min-w-10 items-center justify-center rounded-md px-2 text-sm font-semibold transition-colors duration-(--duration-fast) ease-standard pointer-coarse:min-h-10",
              compact && pressed && "max-sm:hidden",
              pressed ? "bg-foreground text-background" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {short[locale]}
          </button>
        );
      })}
    </div>
  );
}
