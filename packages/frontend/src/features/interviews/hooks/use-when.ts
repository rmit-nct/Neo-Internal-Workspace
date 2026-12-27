"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatDateTime, formatList, formatTimes, formatWeekday, toVietnamDay } from "@/shared/lib/format";
import type { Department } from "../models/schedule";

type Times = { startsAt: string; endsAt: string };

/** Days, times and department names in the person's language, always in Vietnam time. */
export function useWhen() {
  const locale = useLocale();
  const t = useTranslations("department");
  return {
    day: (day: string) => formatWeekday(day, locale),
    times: ({ startsAt, endsAt }: Times) => formatTimes(startsAt, endsAt),
    slot: (slot: Times) => `${formatWeekday(toVietnamDay(slot.startsAt), locale)}, ${formatTimes(slot.startsAt, slot.endsAt)}`,
    moment: (instant: string) => formatDateTime(instant, locale),
    departments: (list: Department[]) => formatList(list.map((d) => t(d)), locale),
  };
}
