"use client";

import { useLocale, useTranslations } from "next-intl";
import { CaretRight } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { formatDate, initials } from "@/shared/lib/format";
import { waitingEdge } from "@/shared/lib/status";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { StatusMark } from "@/shared/components/status-mark";
import { chosenDepartments, type ApplicantSummary } from "../models/applicant";
import { needsDecision } from "../applicant-status";
import { ChoiceList } from "./choice-list";

// Phones (under 768px): each applicant a card, so the decision is visible without scrolling sideways
// (docs/DESIGN.md, "Responsive behaviour"). Each card is one button. Line one: name and date; line two: one
// pill per chosen department, labelled; line three: the choices.
export function ApplicantList({
  applicants,
  selectedId,
  justChanged,
  onOpen,
}: {
  applicants: ApplicantSummary[];
  selectedId: string | null;
  justChanged: string | null;
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("applicants");
  const tDept = useTranslations("department");
  const locale = useLocale();
  const changedId = justChanged?.split(":")[0];
  return (
    <ul aria-label={t("table.caption")} className="flex flex-col gap-1.5">
      {applicants.map((applicant, index) => {
        const selected = applicant.id === selectedId;
        return (
          <li key={applicant.id} className="animate-rise" style={{ "--i": index + 2 } as React.CSSProperties}>
            <button
              type="button"
              data-applicant-id={applicant.id}
              onClick={() => onOpen(applicant.id)}
              aria-label={t("table.openApplicant", { name: applicant.fullName })}
              className={cn(
                "flex w-full items-start gap-3 rounded-box border glass-row p-3 text-left transition-[background-color,translate,scale] duration-(--duration-fast) ease-standard hover:glass-row-hover active:scale-[0.99]",
                selected ? "glass-row-hover shadow-[inset_3px_0_0_var(--link)]" : needsDecision(applicant) && waitingEdge,
                changedId === applicant.id && "animate-flash",
              )}
            >
              <Avatar aria-hidden>
                <AvatarFallback className="bg-muted text-sm font-semibold text-foreground">
                  {initials(applicant.fullName)}
                </AvatarFallback>
              </Avatar>
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="flex items-baseline justify-between gap-3">
                  <span translate="no" className="min-w-0 truncate font-semibold">{applicant.fullName}</span>
                  <span className="tabular shrink-0 text-sm text-muted-foreground">
                    {formatDate(applicant.submittedOn, locale)}
                  </span>
                </span>
                <span className="flex flex-wrap gap-x-3 gap-y-1.5">
                  {chosenDepartments(applicant).map((department) => {
                    const decision = applicant.decisions[department];
                    return (
                      decision && (
                        <span key={department} className="inline-flex items-center gap-1.5">
                          <span translate="no" className="text-sm font-medium text-muted-foreground">
                            {tDept(department)}
                          </span>
                          <StatusMark
                            status={decision.status}
                            className={justChanged === `${applicant.id}:${department}` ? "animate-settle" : undefined}
                          />
                        </span>
                      )
                    );
                  })}
                </span>
                <span className="text-sm">
                  <ChoiceList applicant={applicant} inline />
                </span>
              </span>
              <CaretRight className="mt-2.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
