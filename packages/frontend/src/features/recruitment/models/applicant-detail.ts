import { z } from "zod";
import { toVietnamDay } from "@/shared/lib/format";
import { chosenDepartments, positions, type Applicant } from "./applicant";
import { decisionsFor, notesFor, reviewShape } from "./review";

// One application as GET /api/phase1/staff/applications/:id returns it (the key names come from the
// registration form). Links are checked here, so a stored value that is not http(s) never reaches an <a href>.
const httpUrl = z.string().refine((value) => URL.canParse(value) && /^https?:$/.test(new URL(value).protocol));
const optional = <T extends z.ZodType>(schema: T) => schema.nullish().transform((value) => value ?? null);

export const applicantDetailSchema = z.object({
  id: z.string().min(1),
  term: z.string(),
  spam: z.boolean().optional(),
  email: z.string(),
  verified: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  status: z.string(),
  ...reviewShape,
  fields: z.object({
    fullName: z.string(),
    dateOfBirth: z.string(),
    phone: z.string(),
    school: z.enum(["TBS", "SCD", "SSET"]),
    major: z.string(),
    semester: z.string().regex(/^\d{1,2}$/),
    choice1: z.enum(positions),
    choice2: optional(z.enum(positions)),
    facebook: optional(httpUrl),
    portfolioUrl: optional(httpUrl),
    motivation: z.string(),
    expectations: z.string(),
    questions: optional(z.string()),
    consentOn: z.string(),
    cvName: optional(z.string()),
  }),
});

type ApplicantDetailDto = z.output<typeof applicantDetailSchema>;

/** The record does not carry the CV's size; the list row knows it, and the panel fills it in when rendering. */
export function toApplicant(dto: ApplicantDetailDto): Applicant {
  const f = dto.fields;
  return {
    id: dto.id,
    spam: dto.spam ?? false,
    fullName: f.fullName,
    email: dto.email,
    dateOfBirth: f.dateOfBirth,
    phone: f.phone,
    facebook: f.facebook,
    school: f.school,
    major: f.major,
    semester: Number(f.semester),
    choice1: f.choice1,
    choice2: f.choice2,
    submittedOn: toVietnamDay(dto.verified),
    cv: { fileName: f.cvName ?? "cv.pdf", sizeBytes: null },
    portfolioUrl: f.portfolioUrl,
    answers: { motivation: f.motivation, expectations: f.expectations, questions: f.questions },
    consentOn: toVietnamDay(f.consentOn),
    decisions: decisionsFor(dto, "cv", chosenDepartments(f)),
    notes: { cv: notesFor(dto, "cv"), interview: notesFor(dto, "interview") },
  };
}
