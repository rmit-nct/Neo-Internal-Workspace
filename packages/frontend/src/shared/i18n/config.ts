// Every page is in English and Vietnamese; English is the default (docs/DESIGN.md, "Language and formats").
export const locales = ["en", "vi"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const localeCookie = "NEXT_LOCALE";

export const localeNames: Record<Locale, string> = {
  en: "English",
  vi: "Tiếng Việt",
};

export function isLocale(value: string | undefined): value is Locale {
  return locales.includes(value as Locale);
}
