"use client";

import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Moon, Sun } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

// An outlined tool button (design source: the header of design/landing-page/index-v5.html).
// Both icons are rendered and CSS shows the right one, so server and client markup match.
export function ThemeSwitch({ className }: { className?: string }) {
  const t = useTranslations("shell");
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={t("themeToggle")}
      title={t("themeToggle")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className={cn("bg-transparent", className)}
    >
      <Moon className="size-5 dark:hidden" aria-hidden />
      <Sun className="hidden size-5 dark:block" aria-hidden />
    </Button>
  );
}
