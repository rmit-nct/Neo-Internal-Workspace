"use client";

import { useLocale, useTranslations } from "next-intl";
import { FilePdf } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { waitingBadge, waitingEdge } from "@/shared/lib/status";
import { formatDate, initials } from "@/shared/lib/format";
import { StatusMark } from "@/shared/components/status-mark";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { departments, type ApplicantSummary, type Department } from "../models/applicant";
import { needsDecision, type DecisionCounts } from "../applicant-status";
import { ChoiceList } from "./choice-list";
import { StatusMenu } from "./status-menu";

// Each cell of a row shares one see-through surface (the panel behind the table does the blurring); the first and
// last round it, so a row reads as one soft card on the page instead of a ruled grid.
const cell =
  "border-y glass-row py-3 transition-colors duration-(--duration-fast) group-hover:glass-row-hover group-data-[state=selected]:glass-row-hover first:rounded-l-box first:border-l last:rounded-r-box last:border-r";
// Only while the list is narrow enough to scroll sideways (under 58rem) the name column sticks, and a sticky
// cell must be solid or the cells scrolling under it would show through.
const stickyName =
  "@max-[58rem]:sticky @max-[58rem]:left-0 @max-[58rem]:z-(--z-sticky) @max-[58rem]:bg-card";
// One applicant per row (R1), laptop and tablet widths. The whole row opens the record on click; the name
// is a real button for the keyboard. Phones get ApplicantList instead (docs/DESIGN.md, "Responsive behaviour").
export function ApplicantTable({
  applicants,
  perDepartment,
  only,
  selectedId,
  justChanged,
  onOpen,
  onApprove,
  onReject,
}: {
  applicants: ApplicantSummary[];
  perDepartment: Record<Department, DecisionCounts>;
  /** The departments whose columns show (a manager sees their own only). */
  only?: Department[];
  selectedId: string | null;
  justChanged: string | null;
  onOpen: (id: string) => void;
  // Without both handlers a pending status is a plain mark: decisions are hidden, not disabled.
  onApprove?: (id: string, department: Department) => void;
  onReject?: (id: string, department: Department) => void;
}) {
  const t = useTranslations("applicants.table");
  const tDept = useTranslations("department");
  const locale = useLocale();
  const changedId = justChanged?.split(":")[0];

  return (
    <Table className="border-separate border-spacing-y-1.5">
      <TableCaption className="sr-only">{t("caption")}</TableCaption>
      <TableHeader>
        <TableRow className="border-0 hover:bg-transparent">
          <TableHead className={cn("min-w-64 pl-4", stickyName)}>{t("applicant")}</TableHead>
          {(only ?? departments).map((department) => {
            const waiting = perDepartment[department].pending;
            return (
              <TableHead key={department}>
                <span className="inline-flex items-center gap-1.5">
                  <span translate="no" aria-hidden>{tDept(department)}</span>
                  {waiting > 0 && (
                    <span
                      aria-hidden
                      className={cn("tabular inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs", waitingBadge)}
                    >
                      {waiting}
                    </span>
                  )}
                </span>
                <span className="sr-only">
                  {t("decisionFor", { department: tDept(department) })}
                  {waiting > 0 ? `, ${t("waitingCount", { count: waiting })}` : ""}
                </span>
              </TableHead>
            );
          })}
          <TableHead>{t("choices")}</TableHead>
          <TableHead className="hidden @[68rem]:table-cell">{t("study")}</TableHead>
          <TableHead>{t("submitted")}</TableHead>
          <TableHead>{t("cv")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {applicants.map((applicant, index) => {
          const selected = applicant.id === selectedId;
          const waiting = needsDecision(applicant);
          const flash = changedId === applicant.id && "animate-flash";
          return (
            <TableRow
              key={applicant.id}
              data-state={selected ? "selected" : undefined}
              onClick={() => onOpen(applicant.id)}
              style={{ "--i": index + 2 } as React.CSSProperties}
              className="group animate-rise cursor-pointer border-0 transition-transform duration-(--duration-fast) ease-standard hover:-translate-y-px hover:bg-transparent active:translate-y-0 data-[state=selected]:bg-transparent"
            >
              <TableCell
                className={cn(
                  cell,
                  flash,
                  stickyName,
                  "pl-4",
                  selected
                    ? "shadow-[inset_3px_0_0_var(--link)]"
                    : waiting && waitingEdge,
                )}
              >
                <button
                  type="button"
                  data-applicant-id={applicant.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen(applicant.id);
                  }}
                  aria-label={t("openApplicant", { name: applicant.fullName })}
                  className="flex items-center gap-3 rounded-control text-left"
                >
                  <Avatar aria-hidden>
                    <AvatarFallback className="bg-muted text-sm font-semibold text-foreground">
                      {initials(applicant.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex flex-col">
                    <span translate="no" className="font-semibold text-foreground">{applicant.fullName}</span>
                    <span translate="no" className="text-sm text-muted-foreground">{applicant.email}</span>
                  </span>
                </button>
              </TableCell>

              {(only ?? departments).map((department) => (
                <TableCell key={department} className={cn(cell, flash)}>
                  <DecisionCell
                    applicant={applicant}
                    department={department}
                    animate={justChanged === `${applicant.id}:${department}`}
                    notChosenLabel={t("notChosen")}
                    onApprove={onApprove && (() => onApprove(applicant.id, department))}
                    onReject={onReject && (() => onReject(applicant.id, department))}
                  />
                </TableCell>
              ))}

              <TableCell className={cn(cell, flash)}>
                <ChoiceList applicant={applicant} />
              </TableCell>

              {/* Study is the lowest-priority column (the panel shows it in full): hidden when the list
                  is narrower than 68rem, measured on the list itself. */}
              <TableCell className={cn(cell, flash, "hidden @[68rem]:table-cell")}>
                <span className="flex max-w-52 flex-col">
                  <span className="truncate" title={applicant.major}>{applicant.major}</span>
                  <span className="tabular text-sm text-muted-foreground">
                    <span translate="no">{applicant.school}</span>, {t("semesterValue", { n: applicant.semester })}
                  </span>
                </span>
              </TableCell>

              <TableCell className={cn(cell, flash, "tabular whitespace-nowrap")}>
                {formatDate(applicant.submittedOn, locale)}
              </TableCell>

              <TableCell className={cn(cell, flash, "pr-4")}>
                <Button
                  variant="outline"
                  size="sm"
                  title={t("cvOf", { name: applicant.fullName })}
                  aria-label={t("cvOf", { name: applicant.fullName })}
                  className="bg-transparent"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen(applicant.id);
                  }}
                >
                  <FilePdf className="size-4" aria-hidden />
                  {/* the word only where the list has room; the accessible name is always "CV of <name>" */}
                  <span className="hidden @[72rem]:inline">{t("pdf")}</span>
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

// A department the applicant did not choose stays visually empty, so real statuses stand out;
// screen readers still hear "Not chosen". A pending decision is a menu to decide (Admin may decide for every
// department, working assumption 1); a finished one is a plain mark.
function DecisionCell({
  applicant,
  department,
  animate,
  notChosenLabel,
  onApprove,
  onReject,
}: {
  applicant: ApplicantSummary;
  department: Department;
  animate: boolean;
  notChosenLabel: string;
  onApprove?: () => void;
  onReject?: () => void;
}) {
  const decision = applicant.decisions[department];
  if (!decision) return <span className="sr-only">{notChosenLabel}</span>;
  const settle = animate ? "animate-settle" : undefined;
  if (decision.status === "pending" && onApprove && onReject) {
    return (
      <StatusMenu
        applicantId={applicant.id}
        applicantName={applicant.fullName}
        department={department}
        className={settle}
        onApprove={onApprove}
        onReject={onReject}
      />
    );
  }
  return <StatusMark status={decision.status} className={settle} />;
}
