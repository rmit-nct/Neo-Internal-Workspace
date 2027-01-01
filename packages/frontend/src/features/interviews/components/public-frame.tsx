import { useTranslations } from "next-intl";
import { BrandMark } from "@/shared/components/brand-mark";
import { LanguageSwitch } from "@/shared/components/language-switch";
import { ThemeSwitch } from "@/shared/components/theme-switch";

/** The club's public frame: a slim header with the logo and the switches, and one centred column. */
export function PublicFrame({ children }: { children: React.ReactNode }) {
  const t = useTranslations("shell");
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col px-4 sm:px-6">
      <header className="flex items-center justify-between gap-3 py-4">
        <span translate="no" className="flex items-center gap-3 font-bold">
          <BrandMark className="size-11" />
          {t("clubName")}
        </span>
        <span className="flex items-center gap-2">
          <LanguageSwitch compact />
          <ThemeSwitch />
        </span>
      </header>
      <main id="main" className="flex flex-1 flex-col gap-6 pt-6 pb-12">{children}</main>
    </div>
  );
}
