import { chosenDepartments, departments, type ApplicantSummary, type Department } from "./models/applicant";

export type ListView = "all" | "waiting" | "decided";

// An applicant needs a decision while any department they chose is still pending (BR-12: each decides alone).
export function needsDecision(applicant: ApplicantSummary): boolean {
  return chosenDepartments(applicant).some((department) => applicant.decisions[department]?.status === "pending");
}

// "All" lists the work first: applicants who still need a decision, then the decided ones (order kept inside each).
export function forView(applicants: ApplicantSummary[], view: ListView): ApplicantSummary[] {
  const waiting = applicants.filter(needsDecision);
  const decided = applicants.filter((applicant) => !needsDecision(applicant));
  if (view === "waiting") return waiting;
  if (view === "decided") return decided;
  return [...waiting, ...decided];
}

export type DecisionCounts = { pending: number; approved: number; rejected: number; total: number };

// Per department, the decisions of everyone who chose it (first or second choice). Feeds the split bars
// in the page band and the waiting count in each department's column header.
export function departmentCounts(applicants: ApplicantSummary[]): Record<Department, DecisionCounts> {
  const out = Object.fromEntries(
    departments.map((d) => [d, { pending: 0, approved: 0, rejected: 0, total: 0 }]),
  ) as Record<Department, DecisionCounts>;
  for (const applicant of applicants) {
    for (const department of chosenDepartments(applicant)) {
      const status = applicant.decisions[department]?.status;
      if (!status) continue;
      out[department][status] += 1;
      out[department].total += 1;
    }
  }
  return out;
}

export function viewCounts(applicants: ApplicantSummary[]): Record<ListView, number> {
  const waiting = applicants.filter(needsDecision).length;
  return { all: applicants.length, waiting, decided: applicants.length - waiting };
}
