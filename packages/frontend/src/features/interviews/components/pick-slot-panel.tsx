"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import type { RunChange } from "../hooks/use-schedule";
import { useWhen } from "../hooks/use-when";
import type { Refusal } from "../models/problems";
import type { BookedSlot, Person, Slot } from "../models/schedule";
import { byDay, slotsFor } from "../models/schedule-rules";
import { book } from "../services/interview-service";
import { Panel } from "./panel";
import { Problem } from "./problem";
import { BackupLabel } from "./slot-cells";

/** Gives a person a slot, or moves them to another one. Only slots that suit all their departments are in the list. */
export function PickSlotPanel({ person, from, slots, run, onClose }: { person: Person; from?: BookedSlot; slots: Slot[]; run: RunChange; onClose: () => void }) {
  const t = useTranslations("interviews.pick");
  const when = useWhen();
  const [slotId, setSlotId] = useState("");
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const suitable = slotsFor(slots, person.departments);
  const chosen = suitable.find((slot) => slot.id === slotId);

  async function save() {
    if (!chosen || busy) return;
    setBusy(true);
    const problem = await run(() => book(person.applicationId, chosen.id, from?.id ?? null));
    setBusy(false);
    if (problem) return setRefusal(problem);
    toast.success(t("done", { name: person.name, slot: when.slot(chosen) }));
    onClose();
  }

  return (
    <Panel
      title={t(from ? "moveTitle" : "bookTitle", { name: person.name })}
      description={from ? t("now", { slot: when.slot(from) }) : when.departments(person.departments)}
      slotId={from?.id}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <>
          {from?.booking.mailSentAt && <p className="text-muted-foreground">{t("needsUpdate")}</p>}
          {from && !from.booking.mailSentAt && <p className="text-muted-foreground">{t("tell")}</p>}
          <Problem refusal={refusal} />
          {chosen && (
            <Button type="submit" aria-busy={busy || undefined} className="self-start">
              {t(from ? "move" : "book")}
            </Button>
          )}
        </>
      }
    >
      {suitable.length === 0 ? (
        <p>{t("none", { departments: when.departments(person.departments) })}</p>
      ) : (
        <div role="radiogroup" aria-label={t("label")} className="flex flex-col gap-5">
          {byDay(suitable).map(({ day, slots: list }) => (
            <div key={day} role="group" aria-label={when.day(day)} className="flex flex-col gap-1.5">
              <p aria-hidden className="font-semibold">{when.day(day)}</p>
              {list.map((slot) => (
                <label
                  key={slot.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border bg-card px-3 py-2 hover:bg-accent has-checked:border-link has-checked:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio" name="slot" value={slot.id} checked={slot.id === slotId}
                    onChange={() => { setSlotId(slot.id); setRefusal(null); }}
                    className="size-4 accent-(--link) outline-none"
                  />
                  <span className="tabular font-medium">{when.times(slot)}</span>
                  <span translate="no" className="min-w-0 truncate text-muted-foreground">{slot.room}</span>
                  {slot.extra && <BackupLabel />}
                </label>
              ))}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
