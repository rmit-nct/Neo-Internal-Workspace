"use client";

import { useTranslations } from "next-intl";
import { LockKey, WarningCircle } from "@phosphor-icons/react";
import type { ApiFailure } from "@/shared/lib/api";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

// What the list area shows while the applicants load, and when they cannot be loaded.

export function ListSkeleton() {
  const t = useTranslations("applicants");
  return (
    <div role="status" aria-busy="true" className="glass-table rounded-box border p-1.5 md:p-2">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden className="flex flex-col gap-1.5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-16 rounded-box" />
        ))}
      </div>
    </div>
  );
}

// A failure gets words and a way out: sign in again, or try again. The server's own wording is never shown.
export function ListMessage({ failure, onRetry }: { failure: ApiFailure; onRetry: () => void }) {
  const t = useTranslations("applicants");
  const Icon = failure === "signin" || failure === "forbidden" ? LockKey : WarningCircle;
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-box border border-dashed py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent text-link">
        <Icon className="size-7" weight="fill" aria-hidden />
      </span>
      <p className="text-lg font-semibold">{t(`error.${failure}.title`)}</p>
      <p className="max-w-[48ch] text-sm text-muted-foreground">{t(`error.${failure}.hint`)}</p>
      {failure !== "forbidden" && (
        <Button variant="outline" onClick={onRetry}>
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
