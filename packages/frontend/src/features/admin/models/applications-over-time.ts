import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { toVietnamInput } from "@/shared/lib/vietnam-time";
import type { Overview } from "./overview";

/** More days than this become weeks, so the columns stay wide enough to read. */
const MOST_DAYS = 45;

/** One entry for every day (or week) from the first day of registration until today, also when nobody applied. */
export function applicationsOverTime({ perDay, registration }: Pick<Overview, "perDay" | "registration">) {
  const days = perDay.map(({ day }) => day);
  const today = toVietnamInput(new Date().toISOString()).slice(0, 10);
  const from = [registration.starts, ...days].sort()[0];
  const until = [registration.ends < today ? registration.ends : today, from, ...days].sort().at(-1)!;
  const length = differenceInCalendarDays(parseISO(until), parseISO(from)) + 1;
  const step = length > MOST_DAYS ? 7 : 1;
  const entries = Array.from({ length: Math.ceil(length / step) }, (_, i) => ({
    day: format(addDays(parseISO(from), i * step), "yyyy-MM-dd"),
    count: 0,
  }));
  for (const { day, count } of perDay) entries[Math.floor(differenceInCalendarDays(parseISO(day), parseISO(from)) / step)].count += count;
  return { unit: step === 1 ? ("day" as const) : ("week" as const), entries };
}
