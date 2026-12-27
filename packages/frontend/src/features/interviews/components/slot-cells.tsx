"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CheckCircle, Warning } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { useWhen } from "../hooks/use-when";
import { attendances, type Attendance, type BookedSlot, type Person, type Slot } from "../models/schedule";
import { attendanceTone, emptyState, mailState, type Problem } from "../models/schedule-rules";

// The pieces of one slot. The table (wide screens) and the cards (phones) show the same ones.

/** The name opens the application, but only for someone who may read it. */
export function PersonName({ person }: { person: Person }) {
  const t = useTranslations("interviews");
  if (!person.canOpen) return <span translate="no" className="font-semibold">{person.name}</span>;
  return (
    <Link
      href={`/admin/applicants?round=interview&applicant=${encodeURIComponent(person.applicationId)}`}
      translate="no"
      title={t("openApplication")}
      onClick={(event) => event.stopPropagation()}
      className="rounded-control font-semibold text-link underline-offset-4 hover:underline"
    >
      {person.name}
    </Link>
  );
}

/** What a slot without a person is, in words: free, a backup, not available for a department, over. */
export function EmptySlotText({ slot }: { slot: Slot }) {
  const t = useTranslations("interviews.slot");
  const when = useWhen();
  const state = emptyState(slot);
  const partly = state === "free" && slot.unavailable.length > 0;
  return (
    <span className={cn("flex flex-col", state !== "free" && "text-muted-foreground")}>
      <span className="font-medium">{t(state)}</span>
      {partly && <span className="text-sm text-muted-foreground">{t("notFor", { departments: when.departments(slot.unavailable) })}</span>}
    </span>
  );
}

export function BackupLabel() {
  const t = useTranslations("interviews.slot");
  return <span className="w-fit rounded-full border border-input px-2 text-xs font-medium whitespace-nowrap">{t("backup")}</span>;
}

function Attention({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-start gap-1.5 font-medium">
      <span aria-hidden className="mt-px inline-flex size-4.5 shrink-0 items-center justify-center rounded-full bg-status-pending-bg text-status-pending-fg">
        <Warning weight="fill" className="size-3" />
      </span>
      {children}
    </span>
  );
}

export function RoomText({ slot, problems }: { slot: Slot; problems: Problem[] }) {
  const t = useTranslations("interviews.slot");
  if (slot.room) return <span translate="no" className="break-words">{slot.room}</span>;
  if (problems.includes("noRoom")) return <Attention>{t("noRoom")}</Attention>;
  return <span className="text-muted-foreground">{slot.booking ? t("noRoom") : ""}</span>;
}

/** Whether the person got the email with the time and the room. */
export function MailText({ slot, problems }: { slot: BookedSlot; problems: Problem[] }) {
  const t = useTranslations("interviews.mail");
  const when = useWhen();
  const state = mailState(slot.booking);
  const sentAt = slot.booking.mailSentAt;
  if (state === "sent")
    return (
      <span className="flex items-start gap-1.5 text-status-approved-fg">
        <CheckCircle weight="fill" className="mt-px size-4.5 shrink-0" aria-hidden />
        <span className="flex flex-col">
          <span className="font-medium">{t("sent")}</span>
          {sentAt && <span className="tabular text-sm text-muted-foreground">{when.moment(sentAt)}</span>}
        </span>
      </span>
    );
  if (problems.includes(state)) return <Attention>{t(state)}</Attention>;
  return <span className="text-muted-foreground">{t(state)}</span>;
}

/** Did the person come? A plain select: one tap on a phone at the door of the room. */
export function AttendanceSelect({ slot, onChange }: { slot: BookedSlot; onChange: (attendance: Attendance) => Promise<boolean> }) {
  const t = useTranslations("interviews.attendance");
  const saved = slot.booking.attendance;
  const [chosen, setChosen] = useState<Attendance | null>(null); // shown until the fresh schedule is here
  useEffect(() => setChosen(null), [saved]);
  const value = chosen ?? saved;
  return (
    <select
      aria-label={t("label", { name: slot.booking.name })}
      value={value}
      onClick={(event) => event.stopPropagation()}
      onChange={async (event) => {
        const next = event.target.value as Attendance;
        setChosen(next);
        if (!(await onChange(next))) setChosen(null);
      }}
      className={cn("h-9 w-full max-w-44 rounded-control border border-input bg-card px-2 text-md font-medium md:text-base pointer-coarse:h-11", attendanceTone[value])}
    >
      {attendances.map((key) => (
        <option key={key} value={key}>{t(key)}</option>
      ))}
    </select>
  );
}
