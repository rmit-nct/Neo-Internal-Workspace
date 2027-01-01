"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Staff } from "@/shared/hooks/use-staff";
import { Switch } from "@/shared/ui/switch";
import type { RunChange } from "../hooks/use-schedule";
import type { Refusal } from "../models/problems";
import { departments, type Department, type Slot } from "../models/schedule";
import { setUnavailable } from "../services/interview-service";
import { PanelSection } from "./panel";
import { Problem } from "./problem";

/** Which departments can interview in this slot. A manager switches only their own; the others are plain words. */
export function SlotAvailability({ slot, staff, run }: { slot: Slot; staff: Staff; run: RunChange }) {
  const t = useTranslations("interviews.availability");
  const tDept = useTranslations("department");
  const [busy, setBusy] = useState<Department | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);

  async function change(department: Department, available: boolean) {
    if (busy) return;
    setBusy(department);
    setRefusal(await run(() => setUnavailable(slot.id, department, !available)));
    setBusy(null);
  }

  return (
    <PanelSection title={t("title")}>
      <p className="text-muted-foreground">{t("help")}</p>
      <ul className="flex flex-col gap-1">
        {departments.map((department) => {
          const available = !slot.unavailable.includes(department);
          const needed = slot.booking?.departments.includes(department) ?? false;
          const mine = staff.role === "admin" || staff.dept === department;
          const word = t(needed ? "needed" : available ? "available" : "unavailable");
          const id = `available-${department}`;
          return (
            <li key={department} className="flex min-h-9 items-center gap-3 pointer-coarse:min-h-11">
              {mine && !needed ? (
                <label htmlFor={id} className="w-20 font-medium">{tDept(department)}</label>
              ) : (
                <span className="w-20 font-medium">{tDept(department)}</span>
              )}
              {mine && !needed && (
                <Switch id={id} checked={available} aria-describedby={`${id}-word`} aria-busy={busy === department || undefined} onCheckedChange={(next) => void change(department, next)} />
              )}
              <span id={`${id}-word`} className="text-muted-foreground">{word}</span>
            </li>
          );
        })}
      </ul>
      <Problem refusal={refusal} />
    </PanelSection>
  );
}
