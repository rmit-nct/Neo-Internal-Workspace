"use client";

import { useTranslations } from "next-intl";
import { waitingBadge } from "@/shared/lib/status";
import { TabCount, Tabs, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { useWhen } from "../hooks/use-when";
import { views, type ScheduleView } from "../models/schedule-rules";

/** The filters above the list: a day, and which slots. The counts belong to the chosen day. */
export function ScheduleToolbar({ days, day, view, counts, onDay, onView }: {
  days: string[];
  day: string | null;
  view: ScheduleView;
  counts: Record<ScheduleView, number>;
  onDay: (day: string | null) => void;
  onView: (view: ScheduleView) => void;
}) {
  const t = useTranslations("interviews.filters");
  const when = useWhen();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs value={view} onValueChange={(next) => onView(next as ScheduleView)} className="max-w-full">
        <TabsList aria-label={t("view")} className="max-sm:flex-wrap max-sm:rounded-box">
          {views.map((key) => (
            <TabsTrigger key={key} value={key}>
              {t(key)}
              <TabCount key={counts[key]} className={key === "attention" && counts.attention > 0 ? `border-transparent ${waitingBadge} text-status-pending-fg! ` : ""}>
                {counts[key]}
              </TabCount>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {days.length > 1 && (
        <label className="flex items-center gap-2 font-medium">
          {t("day")}
          <select
            value={day ?? ""}
            onChange={(event) => onDay(event.target.value || null)}
            className="h-9 rounded-control border border-input bg-card px-2 text-md font-normal md:text-base pointer-coarse:h-11"
          >
            <option value="">{t("allDays")}</option>
            {days.map((key) => (
              <option key={key} value={key}>{when.day(key)}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
