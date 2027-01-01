"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import type { RunChange } from "../hooks/use-schedule";
import { useWhen } from "../hooks/use-when";
import type { Refusal } from "../models/problems";
import type { Slot, WaitingPerson } from "../models/schedule";
import { slotsFor } from "../models/schedule-rules";
import { book } from "../services/interview-service";
import { PanelSection } from "./panel";
import { Problem } from "./problem";
import { control } from "./slot-fields";

/** Puts someone who has no slot yet into this free one. */
export function BookPerson({ slot, waiting, run }: { slot: Slot; waiting: WaitingPerson[]; run: RunChange }) {
  const t = useTranslations("interviews.bookPerson");
  const when = useWhen();
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const suitable = waiting.filter((person) => person.cvResultSent && slotsFor([slot], person.departments).length > 0);
  const person = suitable.find((p) => p.applicationId === chosen);

  async function save() {
    if (!person || busy) return;
    setBusy(true);
    const problem = await run(() => book(person.applicationId, slot.id, null));
    setBusy(false);
    setRefusal(problem);
    if (!problem) toast.success(t("done", { name: person.name }));
  }

  return (
    <PanelSection title={t("title")}>
      {suitable.length === 0 ? (
        <p className="text-muted-foreground">{t(waiting.length === 0 ? "nobody" : "nobodySuits")}</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="book-person" className="self-start font-medium">{t("label")}</label>
          <div className="flex flex-wrap gap-2">
            <select
              id="book-person"
              value={person ? chosen : ""}
              onChange={(event) => { setChosen(event.target.value); setRefusal(null); }}
              className={cn("h-9 min-w-0 flex-1 rounded-control border border-input bg-card px-2", control)}
            >
              <option value="">{t("choose")}</option>
              {suitable.map((p) => (
                <option key={p.applicationId} value={p.applicationId}>{p.name}, {p.sid} ({when.departments(p.departments)})</option>
              ))}
            </select>
            {person && <Button type="button" aria-busy={busy || undefined} onClick={() => void save()}>{t("book")}</Button>}
          </div>
        </div>
      )}
      <Problem refusal={refusal} />
    </PanelSection>
  );
}
