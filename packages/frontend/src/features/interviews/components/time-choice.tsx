"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { WarningCircle } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import type { ChoiceResult } from "../hooks/use-my-interview";
import { useWhen } from "../hooks/use-when";
import { offeredTimes, type MyInterview } from "../models/my-interview";
import { byDay } from "../models/schedule-rules";

const tile = "flex min-h-12 items-center justify-between gap-2 rounded-control border px-4 py-2 text-md";

/**
 * The free times per day, and one button that confirms the chosen one. The bar with the button stays at the bottom of
 * the screen, so on a phone the choice and what it means are always in sight.
 */
export function TimeChoice({ interview, onChoose }: { interview: MyInterview; onChoose: (slotId: string) => Promise<ChoiceResult> }) {
  const t = useTranslations("myInterview.choose");
  const when = useWhen();
  const [slotId, setSlotId] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<{ why: "taken" | "busy" | "failed"; slot: string } | null>(null);
  const { mySlot, freeSlots } = interview;
  const chosen = freeSlots.find((slot) => slot.id === slotId);

  async function save() {
    if (!chosen || saving) return;
    setSaving(true);
    setProblem(null);
    const result = await onChoose(chosen.id);
    setSaving(false);
    if (result === "saved" || result === "taken") setSlotId("");
    if (result === "taken" || result === "busy" || result === "failed") setProblem({ why: result, slot: when.slot(chosen) });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="flex flex-col gap-5"
    >
      <div>
        <h2 id="times-title" className="text-lg font-semibold">{t(mySlot ? "changeTitle" : "title")}</h2>
        <p className="mt-1 text-md text-muted-foreground">{t("zone")}</p>
      </div>
      {freeSlots.length === 0 && (
        <p className="rounded-control border bg-card p-4 text-md">{t(mySlot ? "noneToChange" : "none")}</p>
      )}
      <div role="radiogroup" aria-labelledby="times-title" className="flex flex-col gap-5">
        {byDay(offeredTimes(interview)).map(({ day, slots }) => (
          <div key={day} role="group" aria-label={when.day(day)}>
            <h3 className="text-md font-semibold">{when.day(day)}</h3>
            <div className="mt-2 grid grid-cols-2 gap-2 max-[22rem]:grid-cols-1 sm:grid-cols-3">
              {slots.map(({ id, ...times }) =>
                id ? (
                  <label
                    key={id}
                    className={cn(
                      tile,
                      "cursor-pointer border-input bg-card font-semibold transition-colors duration-(--duration-fast) hover:bg-accent has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                    )}
                  >
                    <span className="tabular">{when.times(times)}</span>
                    <input
                      type="radio" name="time" value={id} checked={id === slotId}
                      aria-label={when.slot(times)}
                      onChange={() => { setSlotId(id); setProblem(null); }}
                      className="size-4 shrink-0 scroll-mt-8 scroll-mb-48 accent-(--brand-yellow) outline-none"
                    />
                  </label>
                ) : (
                  <p key={`${times.startsAt}${times.endsAt}`} className={cn(tile, "flex-wrap gap-y-0 text-muted-foreground")}>
                    <span className="tabular">{when.times(times)}</span>
                    <span className="text-sm">{t("taken")}</span>
                  </p>
                ),
              )}
            </div>
          </div>
        ))}
      </div>

      <div role="alert" className={cn(!problem && "hidden")}>
        {problem && (
          <p className="flex items-start gap-2 rounded-control border border-destructive bg-card p-4 text-md">
            <WarningCircle className="mt-0.5 size-5 shrink-0 text-destructive" weight="fill" aria-hidden />
            <span>
              {t(`problems.${problem.why}`, { slot: problem.slot })} {problem.why === "taken" && mySlot && t("keepsOld", { slot: when.slot(mySlot) })}
            </span>
          </p>
        )}
      </div>

      {chosen && (
        <div className="sticky bottom-3 flex flex-col gap-3 rounded-box border bg-card p-4 shadow-overlay sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite" className="text-md">
            <span className="block font-semibold">{when.slot(chosen)}</span>
            {mySlot && <span className="text-base text-muted-foreground">{t("givesUp", { slot: when.slot(mySlot) })}</span>}
          </p>
          <Button type="submit" size="lg" aria-busy={saving || undefined} className="h-12 shrink-0 text-md">
            {t(saving ? "saving" : mySlot ? "confirmChange" : "confirm")}
          </Button>
        </div>
      )}
    </form>
  );
}
