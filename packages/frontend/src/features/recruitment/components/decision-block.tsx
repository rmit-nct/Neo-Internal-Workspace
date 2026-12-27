"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, X } from "@phosphor-icons/react";
import { formatDate } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { statusTone, toneEdge } from "@/shared/lib/status";
import { StatusMark } from "@/shared/components/status-mark";
import { Button } from "@/shared/ui/button";
import type { Decision, Department } from "../models/applicant";

// One block per chosen department (FR-35, BR-12). Working assumption, recorded in the spec:
// Admin may decide for any department; a manager would see only their own department's block.
export function DecisionBlock({
  department,
  decision,
  animateChip,
  sharedByBothChoices,
  asAdmin = false,
  onApprove,
  onReject,
  onReset,
  children,
}: {
  department: Department;
  decision: Decision;
  animateChip: boolean;
  sharedByBothChoices: boolean;
  // Without both handlers the block only reports the status: decisions are hidden, not disabled.
  onApprove?: () => void;
  onReject?: () => void;
  /** Sets a decided status back to pending (allowed until the result is sent). */
  onReset?: () => void;
  asAdmin?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("applicants.decision");
  const tDept = useTranslations("department");
  const locale = useLocale();
  const name = tDept(department);

  const who =
    decision.decidedBy === "admin" ? t("byAdmin") : t("byManager", { department: name });

  return (
    <section
      aria-label={name}
      className={cn(
        "flex flex-col gap-3 rounded-box border border-l-4 bg-card p-4 transition-colors duration-(--duration-base) ease-standard",
        toneEdge[statusTone[decision.status]],
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h4 translate="no" className="text-base font-semibold">{name}</h4>
        <StatusMark status={decision.status} className={animateChip ? "animate-settle" : undefined} />
      </div>

      {sharedByBothChoices && <p className="text-sm text-muted-foreground">{t("oneDecision", { department: name })}</p>}

      {decision.status === "pending" && !(onApprove && onReject) ? (
        <p className="text-sm text-muted-foreground">{t("notDecided")}</p>
      ) : decision.status === "pending" ? (
        <>
          <p className="text-sm text-muted-foreground">{t("notDecided")}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={onApprove}>
              <Check className="size-4" weight="bold" aria-hidden />
              {t("approveFor", { department: name })}
            </Button>
            <Button variant="destructive-outline" onClick={onReject}>
              <X className="size-4" weight="bold" aria-hidden />
              {t("rejectFor", { department: name })}
            </Button>
          </div>
          {asAdmin && <p className="text-xs text-muted-foreground">{t("adminNote", { department: name })}</p>}
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {t("decidedBy", { who, date: decision.decidedOn ? formatDate(decision.decidedOn, locale) : "" })}
          </p>
          {onReset && (
            <Button variant="ghost" size="sm" className="-mx-3" onClick={onReset}>
              {t("reset")}
            </Button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
