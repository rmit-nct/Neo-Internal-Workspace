"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { EnvelopeSimple } from "@phosphor-icons/react";
import { statusTone, toneEdge } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { useQuickChange, type RunChange } from "../hooks/use-schedule";
import { useWhen } from "../hooks/use-when";
import type { Refusal } from "../models/problems";
import type { BookedSlot } from "../models/schedule";
import { isOver, mailState, problemsOf } from "../models/schedule-rules";
import { resolveConfirmation, setAttendance } from "../services/interview-service";
import { PanelSection } from "./panel";
import { Problem } from "./problem";
import { AttendanceSelect, MailText, PersonName } from "./slot-cells";
import type { SlotPanelActions } from "./slot-panel";

/** The person in the slot: their email, whether they came, and moving or removing them. */
export function SlotPerson({
  slot,
  deadlinePassed,
  isAdmin,
  run,
  onMove,
  onRemove,
  onSend,
}: Omit<SlotPanelActions, "onDelete"> & { slot: BookedSlot; deadlinePassed: boolean; isAdmin: boolean; run: RunChange }) {
  const t = useTranslations("interviews.person");
  const when = useWhen();
  const quick = useQuickChange(run);
  const { booking } = slot;
  const mail = mailState(booking);
  const canSend = deadlinePassed && slot.room && !isOver(slot) && (mail === "notSent" || mail === "needsUpdate");

  return (
    <PanelSection title={t("title")}>
      <div className="flex flex-col gap-0.5">
        <span className="text-md"><PersonName person={booking} /></span>
        <span className="text-muted-foreground">
          <span translate="no" className="tabular">{booking.sid}</span>, {when.departments(booking.departments)}
        </span>
        <span className="text-sm text-muted-foreground">{t(booking.bookedBy === "staff" ? "bookedByStaff" : "bookedByApplicant")}</span>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2">
        <dt className="text-muted-foreground">{t("mail")}</dt>
        <dd><MailText slot={slot} problems={problemsOf(slot, deadlinePassed)} /></dd>
        <dt className="text-muted-foreground">{t("attendance")}</dt>
        <dd><AttendanceSelect slot={slot} onChange={(next) => quick(() => setAttendance(booking.applicationId, next))} /></dd>
      </dl>
      {canSend && (
        <Button type="button" variant="outline" className="self-start" onClick={() => onSend(slot)}>
          <EnvelopeSimple aria-hidden />
          {t(mail === "needsUpdate" ? "sendUpdate" : "send")}
        </Button>
      )}
      {mail === "unconfirmed" && <Unconfirmed slot={slot} isAdmin={isAdmin} run={run} />}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => onMove(slot)}>{t("move")}</Button>
        <Button type="button" variant="destructive-outline" onClick={() => onRemove(slot)}>{t("remove")}</Button>
      </div>
    </PanelSection>
  );
}

/** Nobody knows whether the email went out. Only Admin can look in the email provider's log and say what happened. */
function Unconfirmed({ slot, isAdmin, run }: { slot: BookedSlot; isAdmin: boolean; run: RunChange }) {
  const t = useTranslations("interviews.unconfirmed");
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [busy, setBusy] = useState(false);
  async function resolve(sent: boolean) {
    if (busy) return;
    setBusy(true);
    setRefusal(await run(() => resolveConfirmation(slot.booking.applicationId, sent)));
    setBusy(false);
  }
  return (
    <div className={cn("flex flex-col gap-2 rounded-control border border-l-4 p-3", toneEdge[statusTone.pending])}>
      <p className="font-medium">{t("title")}</p>
      <p>{t(isAdmin ? "admin" : "manager")}</p>
      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void resolve(true)}>{t("wasSent")}</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void resolve(false)}>{t("wasNotSent")}</Button>
        </div>
      )}
      <Problem refusal={refusal} />
    </div>
  );
}
