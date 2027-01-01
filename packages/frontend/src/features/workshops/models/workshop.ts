import { z } from "zod";

// The workshops API's JSON (packages/api/workshops.mjs), checked before any screen uses it.
const workshopSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  /** Only a draft can miss its times, room or registration link. */
  startsAt: z.iso.datetime().nullable(),
  /** Always on the day it starts. */
  endsAt: z.iso.datetime().nullable(),
  room: z.string(),
  description: z.string(),
  formUrl: z.string().refine((url) => url === "" || url.startsWith("https://")),
  status: z.enum(["draft", "published", "cancelled"]),
  /** How far the announcement emails are. Only Admin and the Tech Manager get this. */
  emails: z.object({ told: z.boolean(), sent: z.number(), waiting: z.number(), unsent: z.number() }).nullable(),
});
export const workshopListSchema = z.object({ items: z.array(workshopSchema) });
export type Workshop = z.output<typeof workshopSchema>;

export const savedWorkshopSchema = z.object({ id: z.string().min(1) });

/** What the form sends. Times look like "2027-01-05T09:00:00+07:00". */
export type WorkshopInput = Pick<Workshop, "title" | "startsAt" | "endsAt" | "room" | "description" | "formUrl">;

const FORM_HOSTS = ["forms.office.com", "forms.microsoft.com", "forms.cloud.microsoft"];
/** The same rule as the server: the link goes to the whole club, so only Microsoft Forms. */
export function isFormLink(text: string): boolean {
  if (!URL.canParse(text)) return false;
  const url = new URL(text);
  return url.protocol === "https:" && FORM_HOSTS.includes(url.hostname);
}

const reached = (instant: string | null, now: number) => instant !== null && Date.parse(instant) <= now;
/** Over. While it runs, a workshop still counts as upcoming. */
export const isPast = (workshop: Workshop, now: number) => reached(workshop.endsAt ?? workshop.startsAt, now);
/** From then on it can no longer be published, cancelled or emailed about. */
export const hasStarted = (workshop: Workshop, now: number) => reached(workshop.startsAt, now);
/** Whether members already have, or are about to get, an email about it. */
export const isAnnounced = ({ emails }: Workshop) => emails !== null && emails.sent + emails.waiting > 0;

/** A draft that people were already emailed about. It is cancelled, not deleted, so they hear of it. */
export const mustCancel = (workshop: Workshop, now: number) =>
  workshop.status === "draft" && workshop.emails?.told === true && !hasStarted(workshop, now);

/** What still keeps a draft from being published. */
export function missingItems(workshop: Workshop, now: number) {
  const missing: ("date" | "future" | "end" | "room" | "form")[] = [];
  if (!workshop.startsAt) missing.push("date");
  else if (hasStarted(workshop, now)) missing.push("future");
  if (workshop.startsAt && !workshop.endsAt) missing.push("end");
  if (!workshop.room) missing.push("room");
  if (!workshop.formUrl) missing.push("form");
  return missing;
}
