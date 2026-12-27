"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import type { RunChange } from "../hooks/use-schedule";
import type { Refusal } from "../models/problems";
import { checkSlot, emptySlot, planSlots, toManySlots, toOneSlot, type SlotErrors, type SlotValues } from "../models/slot-form";
import { addManySlots, addSlot } from "../services/interview-service";
import { Panel } from "./panel";
import { Problem } from "./problem";
import { DayField, focusFirstError, PlaceFields, SlotInput } from "./slot-fields";

const ID = "add-slot";

/** Many slots at once, one after the other on one day, or a single one. It says what will be made before saving. */
export function AddSlotsPanel({ day, run, onClose, onDone, onDirty }: { day: string; run: RunChange; onClose: () => void; onDone: () => void; onDirty: (dirty: boolean) => void }) {
  const t = useTranslations("interviews.add");
  const tForm = useTranslations("interviews.form");
  const [many, setMany] = useState(true);
  const [values, setValues] = useState<SlotValues>({ ...emptySlot, day });
  const [checked, setChecked] = useState(false); // errors show from the first try on
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const errors: SlotErrors = checked ? checkSlot(values, many) : {};
  const plan = planSlots(values);

  function change(changes: Partial<SlotValues>) {
    setValues((current) => ({ ...current, ...changes }));
    setRefusal(null);
    onDirty(true);
  }

  async function save() {
    if (saving) return;
    const found = checkSlot(values, many);
    setChecked(true);
    if (Object.keys(found).length > 0) return focusFirstError(ID, found);
    setSaving(true);
    setRefusal(null);
    let count = 1;
    const problem = await run(async () => {
      if (many) count = (await addManySlots(toManySlots(values))).created;
      else await addSlot(toOneSlot(values));
    });
    setSaving(false);
    if (problem) return setRefusal(problem);
    toast.success(t("done", { count }));
    onDone();
  }

  const fields = { id: ID, values, errors, onChange: change };
  return (
    <Panel
      title={t("title")}
      description={t("description")}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <>
          <Problem refusal={refusal}>{checked && Object.keys(errors).length > 0 && tForm("checkFields")}</Problem>
          <Button type="submit" aria-busy={saving || undefined} className="self-start">
            {saving ? t("saving") : t("save", { count: many ? plan.length : 1 })}
          </Button>
        </>
      }
    >
      <Tabs value={many ? "many" : "one"} onValueChange={(next) => { setMany(next === "many"); setChecked(false); setRefusal(null); }}>
        <TabsList aria-label={t("mode")}>
          <TabsTrigger value="many">{t("many")}</TabsTrigger>
          <TabsTrigger value="one">{t("one")}</TabsTrigger>
        </TabsList>
      </Tabs>
      <DayField {...fields} />
      <div className="grid grid-cols-2 items-start gap-3">
        <SlotInput {...fields} field="from" type="time" />
        <SlotInput {...fields} field="to" type="time" />
        {many && (
          <>
            <SlotInput {...fields} field="minutes" type="number" inputMode="numeric" min={5} max={240} className="max-w-32" />
            <span />
            <SlotInput {...fields} field="skipFrom" type="time" optional />
            <SlotInput {...fields} field="skipTo" type="time" optional />
          </>
        )}
      </div>
      {many && <Plan plan={plan} />}
      <PlaceFields {...fields} withBackup />
    </Panel>
  );
}

function Plan({ plan }: { plan: { from: string; to: string }[] }) {
  const t = useTranslations("interviews.add");
  return (
    <div className="flex flex-col gap-2 rounded-control bg-muted p-3">
      <p role="status" className="font-medium">{t("plan", { count: plan.length })}</p>
      {plan.length > 0 && (
        <ul className="tabular flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {plan.map(({ from, to }) => (
            <li key={from}>{from} - {to}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
