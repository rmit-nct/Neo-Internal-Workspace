"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import type { Staff } from "@/shared/hooks/use-staff";
import type { RunChange } from "../hooks/use-schedule";
import { useWhen } from "../hooks/use-when";
import type { Refusal } from "../models/problems";
import type { BookedSlot, Schedule, Slot, WaitingPerson } from "../models/schedule";
import { emptyState, isBooked, isOver } from "../models/schedule-rules";
import { changesOf, checkSlot, toValues, type SlotErrors, type SlotValues } from "../models/slot-form";
import { changeSlot } from "../services/interview-service";
import { BookPerson } from "./book-person";
import { Panel, PanelSection } from "./panel";
import { Problem } from "./problem";
import { SlotAvailability } from "./slot-availability";
import { DayField, focusFirstError, PlaceFields, SlotInput } from "./slot-fields";
import { SlotPerson } from "./slot-person";

const ID = "edit-slot";

export type SlotPanelActions = {
  onMove: (slot: BookedSlot) => void;
  onRemove: (slot: BookedSlot) => void;
  onDelete: (slot: Slot) => void;
  onSend: (slot: BookedSlot) => void;
};

/** Everything about one slot in one place: who is in it, its time and room, who can be there, and deleting it. */
export function SlotPanel({
  slot,
  schedule,
  staff,
  run,
  onClose,
  onDirty,
  ...actions
}: SlotPanelActions & {
  slot: Slot;
  schedule: Schedule;
  staff: Staff;
  run: RunChange;
  onClose: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const t = useTranslations("interviews.panel");
  const tSlot = useTranslations("interviews.slot");
  const when = useWhen();
  const form = useSlotForm(slot, run, onDirty);
  const { values, before, errors, dirty, saving, refusal } = form;
  const fields = { id: ID, values, errors, onChange: form.change };
  const newTime = values.day !== before.day || values.from !== before.from || values.to !== before.to;
  const told = slot.booking?.mailSentAt && (newTime || values.room.trim() !== before.room);

  return (
    <Panel
      title={when.slot(slot)}
      description={[isBooked(slot) ? tSlot("booked") : tSlot(emptyState(slot)), slot.extra && tSlot("backup")].filter(Boolean).join(", ")}
      slotId={slot.id}
      onClose={onClose}
      onSubmit={() => void form.save()}
      footer={
        (dirty || refusal) && (
          <>
            <Problem refusal={refusal} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" aria-busy={saving || undefined}>{t(saving ? "saving" : "save")}</Button>
              {!saving && <Button variant="ghost" type="button" onClick={form.discard}>{t("discard")}</Button>}
            </div>
          </>
        )
      }
    >
      {isBooked(slot) ? (
        <SlotPerson slot={slot} deadlinePassed={schedule.deadlinePassed} isAdmin={staff.role === "admin"} run={run} {...actions} />
      ) : (
        !isOver(slot) && <BookPerson key={slot.id} slot={slot} waiting={schedule.waiting as WaitingPerson[]} run={run} />
      )}

      <PanelSection title={t("details")}>
        <DayField {...fields} />
        <div className="grid grid-cols-2 items-start gap-3">
          <SlotInput {...fields} field="from" type="time" />
          <SlotInput {...fields} field="to" type="time" />
        </div>
        <PlaceFields {...fields} withBackup={!isBooked(slot)} />
        {isBooked(slot) && (told || newTime) && (
          <p role="status" className="rounded-control bg-muted p-3">
            {told ? t("willNeedUpdate", { name: slot.booking.name }) : t("tellPerson", { name: slot.booking.name })}
          </p>
        )}
      </PanelSection>

      {!isOver(slot) && <SlotAvailability slot={slot} staff={staff} run={run} />}

      <PanelSection title={t("deleteTitle")}>
        {isBooked(slot) ? (
          <p className="text-muted-foreground">{t("deleteBooked")}</p>
        ) : (
          <Button type="button" variant="destructive-outline" className="self-start" onClick={() => actions.onDelete(slot)}>
            {t("delete")}
          </Button>
        )}
      </PanelSection>
    </Panel>
  );
}

/**
 * The details of the slot. What somebody else changes meanwhile shows up as long as nothing was typed; after that the
 * typed text stays, and only the changed fields are sent.
 */
function useSlotForm(slot: Slot, run: RunChange, onDirty: (dirty: boolean) => void) {
  const t = useTranslations("interviews.panel");
  const [before, setBefore] = useState<SlotValues>(() => toValues(slot));
  const [values, setValues] = useState(before);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const dirty = JSON.stringify(values) !== JSON.stringify(before);
  const errors: SlotErrors = checked ? checkSlot(values, false) : {};

  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  useEffect(() => {
    if (dirty) return;
    setBefore(toValues(slot));
    setValues(toValues(slot));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a new answer of the server arrives
  }, [slot]);

  return {
    values, before, errors, dirty, saving, refusal,
    change: (changes: Partial<SlotValues>) => {
      setValues((current) => ({ ...current, ...changes }));
      setRefusal(null);
    },
    discard: () => {
      setBefore(toValues(slot));
      setValues(toValues(slot));
      setChecked(false);
      setRefusal(null);
    },
    save: async () => {
      if (saving) return;
      const found = checkSlot(values, false);
      setChecked(true);
      if (Object.keys(found).length > 0) return focusFirstError(ID, found);
      const changes = changesOf(before, values);
      if (Object.keys(changes).length > 0) {
        setSaving(true);
        const problem = await run(() => changeSlot(slot.id, changes));
        setSaving(false);
        if (problem) return setRefusal(problem);
        toast.success(t("saved"));
      }
      setBefore(values);
      setChecked(false);
      setRefusal(null);
    },
  };
}
