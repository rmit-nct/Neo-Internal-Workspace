// SAMPLE DATA ONLY. Week 1 has no backend: the view reads these records directly.
// When the backend exists, a service and model replace this file (SPEC-recruitment-desk.md).
// Records come from tasks/recruitment-admin-plan.md. Record 9 (Đỗ Văn I) is spam-marked and is left
// out, because the Spam tab is not part of week 1.

export type Department = "tech" | "hr" | "marcom";

export type Position =
  | "technology"
  | "hr"
  | "contentWriter"
  | "contentCreator"
  | "graphicDesigner"
  | "videoEditor";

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

export type Applicant = {
  id: string;
  fullName: string;
  email: string;
  dateOfBirth: string;
  phone: string;
  facebook: string;
  school: "TBS" | "SCD" | "SSET";
  major: string;
  semester: number;
  choice1: Position;
  choice2: Position | null;
  submittedOn: string;
  cv: { fileName: string; url: string; sizeBytes: number };
  portfolioUrl: string | null;
  answers: { motivation: string; expectations: string; questions: string };
  consentOn: string;
  decisions: Partial<Record<Department, Decision>>;
};

/** The departments an applicant chose, in choice order, each once (both Marcom choices make one decision). */
export function chosenDepartments(applicant: Pick<Applicant, "choice1" | "choice2">): Department[] {
  const list = [positionDepartment[applicant.choice1]];
  if (applicant.choice2) {
    const second = positionDepartment[applicant.choice2];
    if (!list.includes(second)) list.push(second);
  }
  return list;
}

const sampleCv = { fileName: "sample-cv.pdf", url: "/samples/sample-cv.pdf", sizeBytes: 1680 };

const answers = (focus: string) => ({
  motivation: `Sample answer. I want to join NEO Culture Tech to work on ${focus} with other students and learn by doing real club work.`,
  expectations: "Sample answer. I hope to get regular feedback, meet people from other schools and finish at least one project this semester.",
  questions: "Sample answer. How many hours a week do members usually spend on club activities?",
});

const pending: Decision = { status: "pending" };
const byManager = (status: DecisionStatus, decidedOn: string): Decision => ({ status, decidedBy: "manager", decidedOn });

export const sampleApplicants: Applicant[] = [
  {
    id: "app-01",
    fullName: "Nguyễn Văn A",
    email: "s9000001@example.com",
    dateOfBirth: "2006-03-14",
    phone: "0900 000 001",
    facebook: "https://facebook.com/example",
    school: "SSET",
    major: "Software Engineering",
    semester: 2,
    choice1: "technology",
    choice2: null,
    submittedOn: "2026-12-02",
    cv: sampleCv,
    portfolioUrl: null,
    answers: answers("software projects"),
    consentOn: "2026-12-02",
    decisions: { tech: pending },
  },
  {
    id: "app-02",
    fullName: "Trần Thị B",
    email: "s9000002@example.com",
    dateOfBirth: "2005-11-02",
    phone: "0900 000 002",
    facebook: "https://facebook.com/example",
    school: "TBS",
    major: "Marketing",
    semester: 3,
    choice1: "hr",
    choice2: "technology",
    submittedOn: "2026-12-02",
    cv: sampleCv,
    portfolioUrl: null,
    answers: answers("people and events"),
    consentOn: "2026-12-02",
    decisions: { hr: byManager("approved", "2026-12-03"), tech: pending },
  },
  {
    id: "app-03",
    fullName: "Lê Văn C",
    email: "s9000003@example.com",
    dateOfBirth: "2007-06-21",
    phone: "0900 000 003",
    facebook: "https://facebook.com/example",
    school: "SCD",
    major: "Digital Media",
    semester: 1,
    choice1: "graphicDesigner",
    choice2: "contentWriter",
    submittedOn: "2026-12-03",
    cv: sampleCv,
    portfolioUrl: "https://example.com/portfolio/sample-c",
    answers: answers("visual design"),
    consentOn: "2026-12-03",
    decisions: { marcom: pending },
  },
  {
    id: "app-04",
    fullName: "Phạm Thị D",
    email: "s9000004@example.com",
    dateOfBirth: "2004-09-30",
    phone: "0900 000 004",
    facebook: "https://facebook.com/example",
    school: "SCD",
    major: "Professional Communication",
    semester: 4,
    choice1: "videoEditor",
    choice2: "hr",
    submittedOn: "2026-12-03",
    cv: sampleCv,
    portfolioUrl: null,
    answers: answers("video content"),
    consentOn: "2026-12-03",
    decisions: { marcom: byManager("rejected", "2026-12-04"), hr: byManager("rejected", "2026-12-04") },
  },
  {
    id: "app-05",
    fullName: "Hoàng Văn E",
    email: "s9000005@example.com",
    dateOfBirth: "2006-01-17",
    phone: "0900 000 005",
    facebook: "https://facebook.com/example",
    school: "SCD",
    major: "Design Studies",
    semester: 2,
    choice1: "contentCreator",
    choice2: null,
    submittedOn: "2026-12-03",
    cv: sampleCv,
    portfolioUrl: null,
    answers: answers("social media content"),
    consentOn: "2026-12-03",
    decisions: { marcom: byManager("approved", "2026-12-04") },
  },
  {
    id: "app-06",
    fullName: "Vũ Thị F",
    email: "s9000006@example.com",
    dateOfBirth: "2005-04-08",
    phone: "0900 000 006",
    facebook: "https://facebook.com/example",
    school: "SSET",
    major: "Information Technology",
    semester: 3,
    choice1: "technology",
    choice2: "graphicDesigner",
    submittedOn: "2026-12-04",
    cv: sampleCv,
    portfolioUrl: "https://example.com/portfolio/sample-f",
    answers: answers("web development and design"),
    consentOn: "2026-12-04",
    decisions: { tech: byManager("rejected", "2026-12-04"), marcom: byManager("approved", "2026-12-04") },
  },
  {
    id: "app-07",
    fullName: "Đặng Văn G",
    email: "s9000007@example.com",
    dateOfBirth: "2007-08-25",
    phone: "0900 000 007",
    facebook: "https://facebook.com/example",
    school: "TBS",
    major: "Finance",
    semester: 1,
    choice1: "hr",
    choice2: null,
    submittedOn: "2026-12-04",
    cv: sampleCv,
    portfolioUrl: null,
    answers: answers("member experience"),
    consentOn: "2026-12-04",
    decisions: { hr: pending },
  },
  {
    id: "app-08",
    fullName: "Bùi Thị H",
    email: "s9000008@example.com",
    dateOfBirth: "2006-12-12",
    phone: "0900 000 008",
    facebook: "https://facebook.com/example",
    school: "TBS",
    major: "Marketing",
    semester: 2,
    choice1: "contentWriter",
    choice2: "technology",
    submittedOn: "2026-12-04",
    cv: sampleCv,
    portfolioUrl: null,
    answers: answers("writing and tech"),
    consentOn: "2026-12-04",
    decisions: { marcom: byManager("approved", "2026-12-04"), tech: byManager("approved", "2026-12-04") },
  },
  {
    id: "app-10",
    fullName: "Ngô Thị K",
    email: "s9000010@example.com",
    dateOfBirth: "2005-07-03",
    phone: "0900 000 010",
    facebook: "https://facebook.com/example",
    school: "SCD",
    major: "Digital Media",
    semester: 3,
    choice1: "graphicDesigner",
    choice2: null,
    submittedOn: "2026-12-05",
    cv: sampleCv,
    portfolioUrl: "https://example.com/portfolio/sample-k",
    answers: answers("branding"),
    consentOn: "2026-12-05",
    decisions: { marcom: pending },
  },
];
