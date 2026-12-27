import { z } from "zod";

// GET /staff/overview: counts and dates only, never a name.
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
  rounds: z.object({ cv: roundCount, interview: roundCount }),
  outcomes: z.object({ accepted: count, rejected: count, inProgress: count }),
  unconfirmedEmails: count,
  nextDates: z.array(
    z.object({
      key: z.enum([
        "starts", "ends", "semesterStart", "cvResultAt", "interviewResultAt",
        "kickstartAt", "midtermShowcaseAt", "demoDayAt", "firstMeetingAt",
      ]),
      date: z.string(), // the day in Vietnam
      at: z.string().nullable(), // the exact moment, or null for a whole day
    }),
  ),
});
export type Overview = z.output<typeof overviewSchema>;
export type RoundCount = z.output<typeof roundCount>;
export type RoundName = keyof Overview["rounds"];
