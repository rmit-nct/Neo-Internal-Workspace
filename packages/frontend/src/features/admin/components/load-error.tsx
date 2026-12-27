"use client";

import { useTranslations } from "next-intl";
import { CalendarX, WarningCircle } from "@phosphor-icons/react";
import type { ApiFailure } from "@/shared/lib/api";
import { Button } from "@/shared/ui/button";
import { PageMessage } from "./page-message";

// The page's data could not be loaded. "Not found" means there is no current semester yet.
export function LoadError({ failure, onRetry }: { failure: ApiFailure; onRetry: () => void }) {
  const t = useTranslations("admin.loadError");
  const kind = failure === "notFound" || failure === "rateLimited" ? failure : "failed";
  return (
    <PageMessage
      role="alert"
      Icon={kind === "notFound" ? CalendarX : WarningCircle}
      title={t(`${kind}.title`)}
      hint={t(`${kind}.hint`)}
    >
      <Button variant="outline" onClick={onRetry}>
        {t("retry")}
      </Button>
    </PageMessage>
  );
}
