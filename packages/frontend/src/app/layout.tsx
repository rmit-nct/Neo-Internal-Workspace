import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Providers } from "@/shared/layout/providers";
import "./globals.css";

// Be Vietnam Pro ships static weights only; load the four the type scale uses (docs/THEME.md, "Typography").
const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("title") };
}

// The browser chrome colour must be a literal and must equal --background of each mode
// (docs/THEME.md, "One stylesheet"). The literals below are stale: see tasks/design-open-questions.md, item 3.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EEF2F8" },
    { media: "(prefers-color-scheme: dark)", color: "#101528" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html data-scroll-behavior="smooth" lang={locale} className={beVietnamPro.variable} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
