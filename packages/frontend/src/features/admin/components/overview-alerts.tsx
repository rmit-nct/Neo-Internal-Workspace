"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Warning } from "@phosphor-icons/react";
import { formatList } from "@/shared/lib/format";
import { statusTone, toneEdge } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import type { Department } from "../models/department";

/** What is wrong and what to do about it. Shows nothing at all while everything is fine. */
export function OverviewAlerts({ unconfirmedEmails, missingLinks }: { unconfirmedEmails: number; missingLinks: Department[] }) {
  const t = useTranslations("admin.overview.alerts");
  const tDept = useTranslations("department");
  const locale = useLocale();
  if (unconfirmedEmails === 0 && missingLinks.length === 0) return null;

  return (
    <section aria-label={t("label")} className={cn("flex flex-col gap-3 rounded-box border border-l-4 bg-card px-4 py-3", toneEdge[statusTone.pending])}>
      {unconfirmedEmails > 0 && <AlertLine>{t("unconfirmedEmails", { count: unconfirmedEmails })}</AlertLine>}
      {missingLinks.length > 0 && (
        <AlertLine>
          {t("missingLinks", { departments: formatList(missingLinks.map((d) => tDept(d)), locale) })}{" "}
          <Link href="/admin/settings#links" className="font-medium whitespace-nowrap text-link underline underline-offset-4">
            {t("addLink")}
          </Link>
        </AlertLine>
      )}
    </section>
  );
}

function AlertLine({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2">
      <Warning className="mt-0.5 size-5 shrink-0" weight="fill" aria-hidden />
      <span className="max-w-[90ch]">{children}</span>
    </p>
  );
}
