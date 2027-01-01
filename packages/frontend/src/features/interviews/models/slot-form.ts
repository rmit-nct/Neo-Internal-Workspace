import { fromVietnamInput, toVietnamInput } from "@/shared/lib/vietnam-time";
import type { Slot } from "./schedule";

// What is typed in the slot forms, and what is sent. Days are "2027-01-20" and times "09:00", in Vietnam time.
// The server has the last word (interviews.rules.mjs): these checks only answer sooner.

export const MIN_MINUTES = 5;
export const MAX_MINUTES = 240;

export type SlotValues = {
  day: string; from: string; to: string; minutes: string; skipFrom: string; skipTo: string;
  room: string; note: string; extra: boolean;
};
export type SlotField = keyof SlotValues;
export type SlotFieldError = "day" | "time" | "order" | "length" | "minutes" | "breakOrder" | "breakBoth" | "noneFit";
export type SlotErrors = Partial<Record<SlotField, SlotFieldError>>;

export const emptySlot: SlotValues = {
  day: "", from: "", to: "", minutes: "30", skipFrom: "", skipTo: "", room: "", note: "", extra: false,
};

const isDay = (value: string) => /^2\d{3}-\d{2}-\d{2}$/.test(value);
const isTime = (value: string) => /^\d{2}:\d{2}$/.test(value);
const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const timeOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** `many`: from and to are a stretch of time that is cut into slots. Otherwise they are the one slot. */
export function checkSlot(values: SlotValues, many: boolean): SlotErrors {
  const errors: SlotErrors = {};
  const { day, from, to, skipFrom, skipTo } = values;
  if (!isDay(day)) errors.day = "day";
  if (!isTime(from)) errors.from = "time";
  if (!isTime(to)) errors.to = "time";
  if (isTime(from) && isTime(to)) {
    const length = minutesOf(to) - minutesOf(from);
    if (length <= 0) errors.to = "order";
    else if (!many && (length < MIN_MINUTES || length > MAX_MINUTES)) errors.to = "length";
  }
  if (!many) return errors;
  const minutes = Number(values.minutes);
  if (!Number.isInteger(minutes) || minutes < MIN_MINUTES || minutes > MAX_MINUTES) errors.minutes = "minutes";
  if (Boolean(skipFrom) !== Boolean(skipTo)) errors[skipFrom ? "skipTo" : "skipFrom"] = "breakBoth";
  else if (skipFrom && minutesOf(skipFrom) >= minutesOf(skipTo)) errors.skipTo = "breakOrder";
  if (Object.keys(errors).length === 0 && planSlots(values).length === 0) errors.to = "noneFit";
  return errors;
}

/** The slots that "Add many" would make: the same rule as buildSlots on the server. Empty while a field is wrong. */
export function planSlots({ from, to, minutes, skipFrom, skipTo }: SlotValues): { from: string; to: string }[] {
  const length = Number(minutes);
  if (!isTime(from) || !isTime(to) || !Number.isInteger(length) || length < MIN_MINUTES) return [];
  const gap = isTime(skipFrom) && isTime(skipTo) && skipFrom < skipTo ? { from: minutesOf(skipFrom), to: minutesOf(skipTo) } : null;
  const slots = [];
  let start = minutesOf(from);
  while (start + length <= minutesOf(to)) {
    if (gap && start < gap.to && start + length > gap.from) {
      start = gap.to;
      continue;
    }
    slots.push({ from: timeOf(start), to: timeOf(start + length) });
    start += length;
  }
  return slots;
}

const text = (value: string) => value.trim() || null;
const details = ({ room, note, extra }: SlotValues) => ({ room: text(room), note: text(note), extra });
const moment = (day: string, time: string) => fromVietnamInput(`${day}T${time}`);

export const toOneSlot = (values: SlotValues) => ({
  startsAt: moment(values.day, values.from), endsAt: moment(values.day, values.to), ...details(values),
});
export const toManySlots = (values: SlotValues) => ({
  day: values.day, from: values.from, to: values.to, minutes: Number(values.minutes),
  ...(values.skipFrom && { skipFrom: values.skipFrom, skipTo: values.skipTo }),
  ...details(values),
});

export function toValues({ startsAt, endsAt, room, note, extra }: Slot): SlotValues {
  const [day, from] = toVietnamInput(startsAt).split("T");
  return { ...emptySlot, day, from, to: toVietnamInput(endsAt).slice(11), room: room ?? "", note: note ?? "", extra };
}

/** Only what changed, so what someone else changed meanwhile is not overwritten. */
export function changesOf(before: SlotValues, after: SlotValues) {
  const [old, next] = [toOneSlot(before), toOneSlot(after)];
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== old[key as keyof typeof old]));
}
