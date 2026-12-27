"use client";

import { useLocale, useTranslations } from "next-intl";
import { Warning, Info } from "@phosphor-icons/react";
import { formatDate, toVietnamDay } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { statusTone, toneEdge } from "@/shared/lib/status";
import type { RoundStatus } from "../models/review";

// The hold warning (tracker: "if any are undecided, send nothing and warn"). Shown to Admin and managers
// above the list. A manager sees counts for their own department only; the server decides what to send.
export function RoundNotice({ status, asAdmin }: { status: RoundStatus | undefined; asAdmin: boolean }) {
  const t = useTranslations("applicants.notice");
  const tDept = useTranslations("department");
  const locale = useLocale();
  if (!status || status.state === "notScheduled") return null;

  const date = status.resultAt ? formatDate(toVietnamDay(status.resultAt), locale) : "";
  const missing = (status.missingBookingLinks ?? []).map((d) => tDept(d)).join(", ");
  const held = status.state === "held";

  const text =
    status.state === "sent"
      ? t("sent")
      : status.state === "scheduled"
        ? t("scheduled", { date })
        : status.state === "ready"
          ? t("ready")
          : status.reason === "missingBookingLinks"
            ? asAdmin
              ? t("heldLinks", { departments: missing })
              : t("heldLinksMine")
            : status.reason === "cvNotSent"
              ? t("heldCvNotSent")
              : asAdmin
                ? t("heldUndecided", { count: status.undecided })
                : t("heldUndecidedMine", { count: status.undecided });
  const Icon = held ? Warning : Info;

  return (
    <p
      role="status"
      className={cn(
        "mt-4 flex items-start gap-2 rounded-box border bg-card px-4 py-3 text-sm",
        held && ["border-l-4", toneEdge[statusTone.pending]],
      )}
    >
      <Icon className="mt-0.5 size-5 shrink-0" weight={held ? "fill" : "regular"} aria-hidden />
      <span>{text}</span>
    </p>
  );
}
