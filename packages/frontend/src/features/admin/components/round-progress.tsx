"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle } from "@phosphor-icons/react";
import { formatDateTime } from "@/shared/lib/format";
import { waitingBadge } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import { departments } from "../models/department";
import type { RoundCount, RoundName } from "../models/overview";
import type { RoundStatus } from "../models/rounds";

// The applicants page, already filtered to the people of one round who still wait (its own ?round= and ?view=).
const waitingPage: Record<RoundName, string> = {
  cv: "/admin/applicants?view=waiting",
  interview: "/admin/applicants?round=interview&view=waiting",
};

// Yellow means "waiting" and nothing else. Only the round's total is a link: the applicants page cannot filter by
// department, so a department's number would open a longer list than it says.
const waitingPill = cn(
  waitingBadge,
  "tabular inline-flex min-h-7 items-center rounded-full px-3 underline-offset-4 hover:underline pointer-coarse:min-h-11 pointer-coarse:px-4",
);

/** One round: how many people wait, when results go out, and how far each department is. */
export function RoundProgress({ round, counts, status }: { round: RoundName; counts: RoundCount; status: RoundStatus }) {
  const t = useTranslations("admin.overview");
  const name = t(`rounds.${round}`);
  const waiting = t("waiting", { count: status.undecided });

  return (
    <section aria-labelledby={`round-${round}`} className="glass-row flex flex-col gap-4 rounded-box border p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id={`round-${round}`} className="text-lg font-semibold">
            {name}
          </h2>
          {status.undecided > 0 && (
            <Link href={waitingPage[round]} aria-label={t("waitingLink", { round: name, waiting })} className={waitingPill}>
              {waiting}
            </Link>
          )}
          {status.total > 0 && status.undecided === 0 && (
            <p className="flex items-center gap-1.5 text-status-approved-fg">
              <CheckCircle className="size-5" weight="fill" aria-hidden />
              {t("allDecided")}
            </p>
          )}
        </div>
        <p className="text-muted-foreground">{status.total === 0 ? t("nobodyInterview") : <ResultsLine status={status} />}</p>
      </div>
      {status.total > 0 && (
        <ul className="flex flex-col gap-3">
          {departments.map((department) => (
            <DepartmentRow key={department} department={department} count={counts[department]} />
          ))}
        </ul>
      )}
      {/* Said once, in the first round. */}
      {round === "cv" && <p className="max-w-[70ch] text-sm text-muted-foreground">{t("twoChoices")}</p>}
    </section>
  );
}

/** When the result emails of this round go out, or what they wait for. */
function ResultsLine({ status }: { status: RoundStatus }) {
  const t = useTranslations("admin.overview.results");
  const locale = useLocale();
  const date = status.resultAt ? formatDateTime(status.resultAt, locale) : "";
  if (status.state === "held") return t(`held.${status.reason ?? "undecided"}`, { date });
  return t(status.state, { date });
}

function DepartmentRow({
  department,
  count,
}: {
  department: (typeof departments)[number];
  count: RoundCount[(typeof departments)[number]];
}) {
  const t = useTranslations("admin.overview");
  const tDept = useTranslations("department");
  const decided = count.approved + count.rejected;
  const total = decided + count.pending;

  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[4.5rem_minmax(0,1fr)_15rem]">
      <span translate="no" className="font-medium">
        {tDept(department)}
      </span>
      {/* Decided first, then what still waits. Two colours only; the numbers beside it say the same. */}
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
        {decided > 0 && <div className="bg-link" style={{ flexGrow: decided }} />}
        {count.pending > 0 && <div className="bg-status-pending-bg" style={{ flexGrow: count.pending }} />}
      </div>
      <p className="tabular col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:col-start-3">
        {count.pending > 0 && (
          <span className="font-semibold">{t("departmentWaiting", { count: count.pending })}</span>
        )}
        <span className="text-muted-foreground">
          {total === 0 ? t("departmentEmpty") : decided > 0 && t("departmentDecided", { approved: count.approved, rejected: count.rejected })}
        </span>
      </p>
    </li>
  );
}
