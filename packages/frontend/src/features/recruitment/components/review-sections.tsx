"use client";

import { useTranslations } from "next-intl";
import { DecisionBlock } from "./decision-block";
import { InterviewNote } from "./interview-note";
import { chosenDepartments, positionDepartment, type ApplicantSummary, type Department, type RoundName } from "../models/applicant";

export type ReviewControls = {
  summary: ApplicantSummary;
  /** A manager's department, or null for Admin. Decide buttons show for that department only (Admin: all). */
  scope: Department | null;
  /** Saved interview notes of this account's departments, from the single record. */
  notes: Partial<Record<Department, string>>; // filled in by the panel, from the single record
  /** Rounds whose results went out: the server refuses changes, so the controls are not offered. */
  sentRounds: RoundName[];
  onApprove: (round: RoundName, department: Department) => void;
  onReject: (round: RoundName, department: Department) => void;
  onReset: (round: RoundName, department: Department) => void;
  onSaveNote: (department: Department, note: string) => Promise<boolean>;
};

// The decisions of both rounds for one applicant. The CV round lists the chosen departments; the interview
// round lists only the departments that approved the CV, with their notes. Buttons are hidden, not disabled,
// for a department this account cannot decide for (the server refuses it as well).
export function CvDecisions({ controls }: { controls: ReviewControls }) {
  const { summary, scope } = controls;
  // The server closes the CV round once its results are sent or an interview decision exists.
  const closed =
    controls.sentRounds.includes("cv") ||
    Object.values(summary.interview.decisions).some((d) => d.status !== "pending");
  const sameDepartment = summary.choice2 !== null && positionDepartment[summary.choice1] === positionDepartment[summary.choice2];
  return (
    <div className="flex flex-col gap-3">
      {chosenDepartments(summary)
        .filter((department) => !scope || department === scope)
        .map((department) => {
          const decision = summary.decisions[department];
          if (!decision) return null;
          return (
            <DecisionBlock
              key={department}
              department={department}
              decision={decision}
              animateChip={false}
              sharedByBothChoices={sameDepartment}
              asAdmin={scope === null}
              onApprove={() => controls.onApprove("cv", department)}
              onReject={() => controls.onReject("cv", department)}
              onReset={closed || decision.status === "pending" ? undefined : () => controls.onReset("cv", department)}
            />
          );
        })}
    </div>
  );
}

export function InterviewDecisions({ controls }: { controls: ReviewControls }) {
  const { summary, scope } = controls;
  const tDept = useTranslations("department");
  return (
    <div className="flex flex-col gap-3">
      {summary.interview.departments
        .filter((department) => !scope || department === scope)
        .map((department) => {
          const decision = summary.interview.decisions[department];
          if (!decision) return null;
          return (
            <DecisionBlock
              key={department}
              department={department}
              decision={decision}
              animateChip={false}
              sharedByBothChoices={false}
              asAdmin={scope === null}
              onApprove={() => controls.onApprove("interview", department)}
              onReject={() => controls.onReject("interview", department)}
              onReset={controls.sentRounds.includes("interview") || decision.status === "pending" ? undefined : () => controls.onReset("interview", department)}
            >
              <InterviewNote
                key={department + (controls.notes[department] ?? "")}
                departmentName={tDept(department)}
                initial={controls.notes[department] ?? ""}
                onSave={(note) => controls.onSaveNote(department, note)}
              />
            </DecisionBlock>
          );
        })}
    </div>
  );
}
