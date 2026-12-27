"use client";

import Link from "next/link";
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
  const locale = useLocale();
  if (!status) return null;

  const state = status.state === "notScheduled" ? "" : stateText(status);
  const slots = slotWarning(status);
  if (!state && !slots) return null;

  function stateText({ state, reason, undecided, resultAt }: RoundStatus) {
    if (state === "scheduled") return t("scheduled", { date: resultAt ? formatDate(toVietnamDay(resultAt), locale) : "" });
    if (state !== "held") return t(state === "sent" ? "sent" : "ready");
    if (reason === "cvNotSent") return t("heldCvNotSent");
    if (reason === "noSlotDeadline") return t(asAdmin ? "heldNoDeadline" : "heldNoDeadlineMine");
    if (reason === "noSuitableSlots") return t("heldNoSlots");
    if (reason === "appUrlMissing") return t(asAdmin ? "heldNoAddress" : "heldNoAddressMine");
    return t(asAdmin ? "heldUndecided" : "heldUndecidedMine", { count: undecided });
  }

  // Said before the result date as well, while there is still time to add slots. The server sends the shortage to
  // Admin only, and a manager gets the number for their own department.
  function slotWarning({ withoutSlots = 0, slotShortage = 0 }: RoundStatus) {
    if (withoutSlots > 0) return t(asAdmin ? "withoutSlots" : "withoutSlotsMine", { count: withoutSlots });
    return slotShortage > 0 ? t("slotShortage", { count: slotShortage }) : "";
  }

  const warns = status.state === "held" || slots !== "";
  const Icon = warns ? Warning : Info;
  return (
    <p
      role="status"
      className={cn(
        "mt-4 flex items-start gap-2 rounded-box border bg-card px-4 py-3 text-sm",
        warns && ["border-l-4", toneEdge[statusTone.pending]],
      )}
    >
      <Icon className="mt-0.5 size-5 shrink-0" weight={warns ? "fill" : "regular"} aria-hidden />
      <span>
        {[state, slots].filter(Boolean).join(" ")}{" "}
        {(slots !== "" || status.reason === "noSuitableSlots") && (
          <Link href="/admin/interviews" className="font-medium text-link underline underline-offset-4">
            {t("openInterviews")}
          </Link>
        )}
      </span>
    </p>
  );
}
