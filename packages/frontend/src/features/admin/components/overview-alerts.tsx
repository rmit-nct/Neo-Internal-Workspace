"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Info, Warning } from "@phosphor-icons/react";
import { statusTone, toneEdge } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import type { OverviewProblems } from "../hooks/use-overview";

const link = "font-medium text-link underline underline-offset-4";

/** What is wrong and what to do about it. Shows nothing at all while everything is fine. */
export function OverviewAlerts({ problems }: { problems: OverviewProblems }) {
  const t = useTranslations("admin.overview.alerts");
  const { unconfirmedEmails, noDeadline, withoutSlots, slotShortage, noAddress } = problems;

  const lines = [
    unconfirmedEmails > 0 && t("unconfirmedEmails", { count: unconfirmedEmails }),
    noDeadline && (
      <>
        {t("noDeadline")}{" "}
        <Link href="/admin/settings#results" className={link}>
          {t("setDeadline")}
        </Link>
      </>
    ),
    // Without any suitable slot, "slots are missing" would say the same thing twice.
    (withoutSlots > 0 || slotShortage > 0) && (
      <>
        {withoutSlots > 0 ? t("withoutSlots", { count: withoutSlots }) : t("slotShortage", { count: slotShortage })}{" "}
        <Link href="/admin/interviews" className={link}>
          {t("openInterviews")}
        </Link>
      </>
    ),
    noAddress && t("noAddress"),
  ].filter(Boolean);
  if (lines.length === 0) return null;

  return (
    <section aria-label={t("label")} className={cn("flex flex-col gap-3 rounded-box border border-l-4 bg-card px-4 py-3", toneEdge[statusTone.pending])}>
      {lines.map((line, i) => (
        <p key={i} className="flex items-start gap-2">
          <Warning className="mt-0.5 size-5 shrink-0" weight="fill" aria-hidden />
          <span className="max-w-[90ch]">{line}</span>
        </p>
      ))}
    </section>
  );
}

/** Not a problem, only something that is easy to forget: nobody is named under the emails yet. */
export function SignatureReminder() {
  const t = useTranslations("admin.overview.signature");
  return (
    <p className="flex items-start gap-2 rounded-box border bg-card px-4 py-3">
      <Info className="mt-0.5 size-5 shrink-0" aria-hidden />
      <span className="max-w-[90ch]">
        {t("text")}{" "}
        <Link href="/admin/emails?email=signature" className={link}>
          {t("link")}
        </Link>
      </span>
    </p>
  );
}
