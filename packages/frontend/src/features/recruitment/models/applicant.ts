// The shapes the recruitment screens work with, and the rules that tie them together.
// The API's JSON is checked and turned into these in the other files of this folder
// (applicant-list.ts, and later applicant-detail.ts); screens never see the raw JSON.

export type Department = "tech" | "hr" | "marcom";

export const positions = [
  "technology",
  "hr",
  "contentWriter",
  "contentCreator",
  "graphicDesigner",
  "videoEditor",
] as const;

export type Position = (typeof positions)[number];

// Positions and their department (BR-10, proposal §2).
export const positionDepartment: Record<Position, Department> = {
  technology: "tech",
  hr: "hr",
  contentWriter: "marcom",
  contentCreator: "marcom",
  graphicDesigner: "marcom",
  videoEditor: "marcom",
};

export const departments: Department[] = ["tech", "hr", "marcom"];

export type DecisionStatus = "pending" | "approved" | "rejected";

export type Decision = {
  status: DecisionStatus;
  decidedBy?: "manager" | "admin";
  decidedOn?: string; // ISO date
};

/** The two review rounds. The interview only exists for departments that approved the CV. */
export type RoundName = "cv" | "interview";

export type Applicant = {
  id: string;
  spam?: boolean;
  fullName: string;
  email: string;
  dateOfBirth: string;
  phone: string;
  facebook: string | null;
  school: "TBS" | "SCD" | "SSET";
  major: string;
  semester: number;
  choice1: Position;
  choice2: Position | null;
  submittedOn: string;
  // The CV file itself is fetched through a short-lived link (never stored on the record).
  cv: { fileName: string; sizeBytes: number | null };
  portfolioUrl: string | null;
  answers: { motivation: string; expectations: string; questions: string | null };
  consentOn: string;
  decisions: Partial<Record<Department, Decision>>;
  /** Saved notes by round and department (single record only; never in the list). */
  notes: Record<RoundName, Partial<Record<Department, string>>>;
};

/** What the list shows. The list endpoint leaves out phone, date of birth, answers and the CV link on purpose. */
export type ApplicantSummary = Pick<
  Applicant,
  "id" | "fullName" | "email" | "school" | "major" | "semester" | "choice1" | "choice2" | "submittedOn" | "decisions"
> & {
  cv: Pick<Applicant["cv"], "fileName" | "sizeBytes">;
  /** The departments that interview this applicant (those that approved the CV) and their interview decisions. */
  interview: { departments: Department[]; decisions: Partial<Record<Department, Decision>> };
};

/**
 * The applicant as one round sees it: `decisions` holds that round's statuses, so the table, the counts and the
 * tabs work the same for both rounds. The interview round lists only applicants that reached it.
 */
export function inRound(applicant: ApplicantSummary, round: RoundName): ApplicantSummary | null {
  if (round === "cv") return applicant;
  if (!applicant.interview.departments.length) return null;
  return { ...applicant, decisions: applicant.interview.decisions };
}

/** The departments an applicant chose, in choice order, each once (both Marcom choices make one decision). */
export function chosenDepartments(applicant: Pick<Applicant, "choice1" | "choice2">): Department[] {
  const list = [positionDepartment[applicant.choice1]];
  if (applicant.choice2) {
    const second = positionDepartment[applicant.choice2];
    if (!list.includes(second)) list.push(second);
  }
  return list;
}

/**
 * A manager sees the status of their own department only (the user's decision, 17/12/2026). Everyone else
 * (Admin) keeps every department. The server already limits which applicants a manager receives.
 */
export function scopeToDepartment<T extends { decisions: Partial<Record<Department, Decision>> }>(
  applicant: T,
  department: Department | null,
): T {
  if (!department) return applicant;
  const own = applicant.decisions[department];
  return { ...applicant, decisions: own ? { [department]: own } : {} };
}
