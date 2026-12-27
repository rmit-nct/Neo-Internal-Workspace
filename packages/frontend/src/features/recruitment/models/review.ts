import { z } from "zod";
import { toVietnamDay } from "@/shared/lib/format";
import type { Decision, Department } from "./applicant";

// What the server says about an application's decisions (the same shape comes with the list rows, the
// single record and the answer to a saved decision). The server already limits it to what this account may
// see: a manager gets their own department's rows only, and notes come only with the single record.
export type Round = "cv" | "interview";

const department = z.enum(["tech", "hr", "marcom"]);
const row = z.object({
  round: z.enum(["cv", "interview"]),
  department,
  status: z.enum(["approved", "rejected"]).nullable(),
  note: z.string().nullish().transform((value) => value ?? null),
  decidedByRole: z.enum(["admin", "manager"]),
  decidedAt: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
});

export const reviewShape = {
  decisions: z.array(row),
  interviewDepartments: z.array(department),
};
export const reviewSchema = z.object(reviewShape);
export type Review = z.output<typeof reviewSchema>;

/** One round's decision for each given department; a department with no saved status is pending. */
export function decisionsFor(
  review: Pick<Review, "decisions">,
  round: Round,
  departments: Department[],
): Partial<Record<Department, Decision>> {
  const out: Partial<Record<Department, Decision>> = {};
  for (const name of departments) {
    const saved = review.decisions.find((d) => d.round === round && d.department === name);
    out[name] = saved?.status
      ? { status: saved.status, decidedBy: saved.decidedByRole, decidedOn: toVietnamDay(saved.decidedAt) }
      : { status: "pending" };
  }
  return out;
}

/** The saved notes of one round, by department. */
export function notesFor(review: Pick<Review, "decisions">, round: Round): Partial<Record<Department, string>> {
  const out: Partial<Record<Department, string>> = {};
  for (const d of review.decisions) if (d.round === round && d.note) out[d.department] = d.note;
  return out;
}

// GET /staff/rounds: where each round stands, for the notice above the list.
export const roundsSchema = z.object({
  semesterId: z.string().nullable(),
  rounds: z.array(
    z.object({
      round: z.enum(["cv", "interview"]),
      resultAt: z.string().nullable(),
      state: z.enum(["notScheduled", "scheduled", "held", "ready", "sent"]),
      held: z.boolean(),
      reason: z.enum(["undecided", "cvNotSent", "noSlotDeadline", "noSuitableSlots", "appUrlMissing"]).optional(),
      total: z.number().int().nonnegative(),
      undecided: z.number().int().nonnegative(),
      /** Passed people no slot suits. A manager gets the number of their own department. */
      withoutSlots: z.number().int().positive().optional(),
      /** How many slots are missing to give everyone one. Admin only. */
      slotShortage: z.number().int().positive().optional(),
    }),
  ),
});
export type RoundsStatus = z.output<typeof roundsSchema>;
export type RoundStatus = RoundsStatus["rounds"][number];
