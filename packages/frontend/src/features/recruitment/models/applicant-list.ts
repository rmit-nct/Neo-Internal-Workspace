import { z } from "zod";
import { chosenDepartments, positions, type ApplicantSummary, type Decision, type Department } from "./applicant";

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
});

export const applicantListSchema = z.object({
  total: z.number().int().nonnegative(),
  items: z.array(row),
});

type ApplicantRow = z.output<typeof row>;

// The club works in Vietnam time, so a late-evening submission keeps its local calendar day.
const vietnamDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function toApplicantSummary(item: ApplicantRow): ApplicantSummary {
  // The server has no per-department decisions yet (they arrive with the CV-decision task), so every
  // department the applicant chose is still waiting.
  const decisions: Partial<Record<Department, Decision>> = {};
  for (const department of chosenDepartments(item)) decisions[department] = { status: "pending" };
  return {
    id: item.id,
    fullName: item.fullName,
    email: item.email,
    school: item.school,
    major: item.major,
    semester: Number(item.semester),
    choice1: item.choice1,
    choice2: item.choice2,
    submittedOn: vietnamDay.format(new Date(item.submittedAt)),
    cv: { fileName: item.cvName ?? "cv.pdf", sizeBytes: item.cvBytes },
    decisions,
  };
}
