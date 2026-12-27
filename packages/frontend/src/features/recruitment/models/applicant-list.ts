import { z } from "zod";
import { toVietnamDay } from "@/shared/lib/format";
import { chosenDepartments, positions, type ApplicantSummary } from "./applicant";
import { decisionsFor, reviewShape, type Review } from "./review";

// The list endpoint's JSON (GET /api/phase1/staff/applications), checked before any screen uses it.
// If the server's shape changes, parsing fails loudly instead of showing blank cells.
const row = z.object({
  id: z.string().min(1),
  fullName: z.string(),
  email: z.string(),
  school: z.enum(["TBS", "SCD", "SSET"]),
  major: z.string(),
  semester: z.string().regex(/^\d{1,2}$/),
  choice1: z.enum(positions),
  choice2: z.enum(positions).nullable(),
  cvName: z.string().nullable(),
  cvBytes: z.number().int().nonnegative(),
  submittedAt: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  status: z.string(),
  ...reviewShape,
});

export const applicantListSchema = z.object({
  total: z.number().int().nonnegative(),
  items: z.array(row),
});

type ApplicantRow = z.output<typeof row>;

export function toApplicantSummary(item: ApplicantRow): ApplicantSummary {
  const summary = {
    id: item.id,
    fullName: item.fullName,
    email: item.email,
    school: item.school,
    major: item.major,
    semester: Number(item.semester),
    choice1: item.choice1,
    choice2: item.choice2,
    submittedOn: toVietnamDay(item.submittedAt),
    cv: { fileName: item.cvName ?? "cv.pdf", sizeBytes: item.cvBytes },
  };
  return withReview(summary, item);
}

/** The summary with its decisions taken from a server answer (a list row, or the answer to a saved decision). */
export function withReview(
  summary: Omit<ApplicantSummary, "decisions" | "interview"> | ApplicantSummary,
  review: Pick<Review, "decisions" | "interviewDepartments">,
): ApplicantSummary {
  return {
    ...summary,
    decisions: decisionsFor(review, "cv", chosenDepartments(summary)),
    interview: {
      departments: review.interviewDepartments,
      decisions: decisionsFor(review, "interview", review.interviewDepartments),
    },
  };
}
