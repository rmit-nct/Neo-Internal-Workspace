import { z } from "zod";

// GET /staff/rounds: where each round stands. `undecided` counts people, not departments, so it equals the
// "Waiting" tab on the applicants page.
export const roundsSchema = z.object({
  rounds: z.array(
    z.object({
      round: z.enum(["cv", "interview"]),
      resultAt: z.string().nullable(),
      state: z.enum(["notScheduled", "scheduled", "held", "ready", "sent"]),
      reason: z.enum(["undecided", "missingBookingLinks", "cvNotSent"]).optional(),
      total: z.number().int().nonnegative(),
      undecided: z.number().int().nonnegative(),
    }),
  ),
});
export type RoundStatus = z.output<typeof roundsSchema>["rounds"][number];
