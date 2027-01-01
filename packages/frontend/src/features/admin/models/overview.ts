import { z } from "zod";

// GET /staff/overview: counts and dates only, never a name.

/** The dates Admin sets on the settings page. The server also sends the ones of other workstreams. */
const dateKeys = ["starts", "ends", "cvResultAt", "slotDeadlineAt", "interviewResultAt"] as const;
type DateKey = (typeof dateKeys)[number];
const isShown = <T extends { key: string }>(entry: T): entry is T & { key: DateKey } =>
  (dateKeys as readonly string[]).includes(entry.key);

const count = z.number().int().nonnegative();
const departmentCount = z.object({ pending: count, approved: count, rejected: count });
const roundCount = z.object({ tech: departmentCount, hr: departmentCount, marcom: departmentCount });

export const overviewSchema = z.object({
  semesterId: z.string(),
  registration: z.object({
    state: z.enum(["open", "upcoming", "closed"]),
    starts: z.string(),
    ends: z.string(),
    opened: z.boolean(),
  }),
  applications: count,
  /** Only the days on which someone applied, in order. */
  perDay: z.array(z.object({ day: z.string(), count })),
  rounds: z.object({ cv: roundCount, interview: roundCount }),
  outcomes: z.object({ accepted: count, rejected: count, inProgress: count }),
  unconfirmedEmails: count,
  nextDates: z
    .array(
      z.object({
        key: z.string(),
        date: z.string(), // the day in Vietnam
        at: z.string().nullable(), // the exact moment, or null for a whole day
      }),
    )
    .transform((dates) => dates.filter(isShown)),
});
export type Overview = z.output<typeof overviewSchema>;
export type RoundCount = z.output<typeof roundCount>;
export type RoundName = keyof Overview["rounds"];
