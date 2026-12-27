"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { EnvelopeSimple, Plus } from "@phosphor-icons/react";
import { PageBand } from "@/shared/components/page-band";
import { Button } from "@/shared/ui/button";
import { useWhen } from "../hooks/use-when";
import type { Schedule } from "../models/schedule";
import { forView, isBooked, stageOf } from "../models/schedule-rules";

/** The top of the page: where the round is now, the numbers, and what to do next. */
export function ScheduleBand({ schedule, isAdmin, onAdd, onSend }: { schedule: Schedule | null; isAdmin: boolean; onAdd: () => void; onSend: () => void }) {
  const t = useTranslations("interviews");
  return (
    <PageBand title={<span id="interviews-title" tabIndex={-1} className="outline-none">{t("title")}</span>}>
      {/* The height is kept while loading, so the page does not jump. */}
      <div className="flex min-h-32 flex-col gap-5 lg:min-h-20">
        {schedule && (
          <>
            <StageSentence schedule={schedule} isAdmin={isAdmin} />
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <Figures schedule={schedule} />
              {schedule.slots.length > 0 && <Actions schedule={schedule} onAdd={onAdd} onSend={onSend} />}
            </div>
          </>
        )}
      </div>
    </PageBand>
  );
}

function StageSentence({ schedule, isAdmin }: { schedule: Schedule; isAdmin: boolean }) {
  const t = useTranslations("interviews.stage");
  const when = useWhen();
  const stage = stageOf(schedule);
  const deadline = schedule.slotDeadlineAt ? when.moment(schedule.slotDeadlineAt) : "";
  return (
    <p className="max-w-[75ch] text-md">
      {t(stage, { deadline })}{" "}
      {!schedule.slotDeadlineAt &&
        (isAdmin ? (
          <Link href="/admin/settings#results" className="font-medium text-link underline underline-offset-4">{t("setDeadline")}</Link>
        ) : (
          t("askDeadline")
        ))}
    </p>
  );
}

function Figures({ schedule }: { schedule: Schedule }) {
  const t = useTranslations("interviews.figures");
  const free = forView(schedule, "free");
  const figures = [
    ["slots", schedule.slots.length],
    ["booked", schedule.slots.filter(isBooked).length],
    ["free", free.length],
    ["waiting", schedule.waiting.length],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:flex-wrap">
      {figures.map(([key, value]) => (
        <div key={key} className="flex flex-col-reverse justify-end">
          <dt className="text-sm text-muted-foreground">
            {t(key)} {key === "free" && free.some((slot) => slot.extra) && t("backup", { count: free.filter((slot) => slot.extra).length })}
          </dt>
          <dd className="tabular text-xl font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Actions({ schedule, onAdd, onSend }: { schedule: Schedule; onAdd: () => void; onSend: () => void }) {
  const t = useTranslations("interviews");
  // Sending is refused before the deadline, so the button is not there yet: the sentence above says from when.
  const canSend = schedule.deadlinePassed && schedule.slots.some(isBooked);
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant={canSend ? "outline" : "default"} className={canSend ? "bg-transparent" : "bg-foreground text-background hover:bg-foreground/90"} onClick={onAdd}>
        <Plus aria-hidden />
        {t("addSlots")}
      </Button>
      {canSend && (
        <Button className="bg-foreground text-background hover:bg-foreground/90" onClick={onSend}>
          <EnvelopeSimple aria-hidden />
          {t("sendConfirmations")}
        </Button>
      )}
    </div>
  );
}
