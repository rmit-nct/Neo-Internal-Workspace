import { toVietnamDay } from "@/shared/lib/format";
import type { Attendance, BookedSlot, Booking, Department, Schedule, Slot } from "./schedule";

// What the page says about a slot, worked out from the server's answer. Pure functions, no React.

export const isBooked = (slot: Slot): slot is BookedSlot => slot.booking !== null;
export const isOver = (slot: Slot, now = Date.now()) => new Date(slot.startsAt).getTime() <= now;
export const dayOf = (slot: Slot) => toVietnamDay(slot.startsAt);

/** Where the confirmation email of a booking stands. "unconfirmed": nobody knows whether it went out. */
export type MailState = "unconfirmed" | "needsUpdate" | "sent" | "notSent";
export function mailState(booking: Booking): MailState {
  if (booking.mailUnconfirmed) return "unconfirmed";
  if (booking.mailNeedsUpdate) return "needsUpdate";
  return booking.mailSentAt ? "sent" : "notSent";
}

/** What somebody has to do about a booking. */
export type Problem = "noRoom" | MailState;

/**
 * Rooms and emails come after the sign-up deadline, so a missing one is a problem only from then on. After the
 * interview has started nothing can be sent any more. An unconfirmed email always needs someone to look.
 */
export function problemsOf(slot: Slot, deadlinePassed: boolean): Problem[] {
  if (!isBooked(slot)) return [];
  const mail = mailState(slot.booking);
  const problems: Problem[] = [];
  if (!isOver(slot)) {
    if (!slot.room && deadlinePassed) problems.push("noRoom");
    if (mail === "needsUpdate" || (mail === "notSent" && deadlinePassed)) problems.push(mail);
  }
  if (mail === "unconfirmed") problems.push(mail);
  return problems;
}

/** The status word of a slot that has nobody in it. */
export type EmptyState = "free" | "unavailable" | "over";
export function emptyState(slot: Slot): EmptyState {
  if (isOver(slot)) return "over";
  return slot.unavailable.length === 3 ? "unavailable" : "free";
}
const isFree = (slot: Slot) => !isBooked(slot) && emptyState(slot) === "free";

/** Which slots a person with these departments can be put in. The server checks it again. */
export const slotsFor = (slots: Slot[], departments: Department[]) =>
  slots.filter((slot) => isFree(slot) && !departments.some((d) => slot.unavailable.includes(d)));

export const views = ["all", "booked", "free", "attention"] as const;
export type ScheduleView = (typeof views)[number];
export function forView(schedule: Schedule, view: ScheduleView): Slot[] {
  const { slots, deadlinePassed } = schedule;
  if (view === "booked") return slots.filter(isBooked);
  if (view === "free") return slots.filter(isFree);
  if (view === "attention") return slots.filter((slot) => problemsOf(slot, deadlinePassed).length > 0);
  return slots;
}

/** The slots of each day, in order of time. The server already sorts them. */
export function byDay<T extends { startsAt: string }>(slots: T[]): { day: string; slots: T[] }[] {
  const days = new Map<string, T[]>();
  for (const slot of slots) {
    const day = toVietnamDay(slot.startsAt);
    days.set(day, [...(days.get(day) ?? []), slot]);
  }
  return [...days].map(([day, list]) => ({ day, slots: list }));
}

/** Where the round is now: the page says it in one sentence. */
export type RoundStage = "noSlots" | "noDeadline" | "beforeLinks" | "choosing" | "toConfirm" | "confirmed";
export function stageOf({ slots, waiting, slotDeadlineAt, deadlinePassed }: Schedule): RoundStage {
  if (slots.length === 0) return "noSlots";
  if (!slotDeadlineAt) return "noDeadline";
  const booked = slots.filter(isBooked);
  if (deadlinePassed) {
    const open = booked.some((slot) => !isOver(slot) && mailState(slot.booking) !== "sent");
    return booked.length > 0 && !open ? "confirmed" : "toConfirm";
  }
  // People can choose from the moment the email with their link went out.
  return booked.length === 0 && waiting.length > 0 && !waiting.some((p) => p.cvResultSent) ? "beforeLinks" : "choosing";
}

/** Who gets an email when "Send" is pressed for these slots, and who does not. */
export function confirmationPlan(slots: BookedSlot[]) {
  const open = slots.filter((slot) => mailState(slot.booking) !== "sent");
  const unconfirmed = open.filter((slot) => mailState(slot.booking) === "unconfirmed");
  const rest = open.filter((slot) => mailState(slot.booking) !== "unconfirmed");
  const over = rest.filter((slot) => isOver(slot));
  const noRoom = rest.filter((slot) => !isOver(slot) && !slot.room);
  return { ready: rest.filter((slot) => !isOver(slot) && slot.room), skipped: { noRoom, over, unconfirmed } };
}

export const attendanceTone: Record<Attendance, string> = {
  unknown: "text-muted-foreground",
  present: "text-status-approved-fg",
  absent: "text-status-rejected-fg",
};
