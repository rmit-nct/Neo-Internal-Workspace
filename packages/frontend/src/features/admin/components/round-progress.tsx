"use client";

import { useLocale, useTranslations } from "next-intl";
import { CheckCircle } from "@phosphor-icons/react";
import { formatDateTime } from "@/shared/lib/format";
import { departments } from "../models/department";
import type { RoundCount, RoundName } from "../models/overview";
import type { RoundStatus } from "../models/rounds";
import { ChartCard } from "./chart-card";

/** One round: when its results go out, and one ring per department that fills up as it decides. */
export function RoundProgress({ round, counts, status }: { round: RoundName; counts: RoundCount; status: RoundStatus }) {
  const t = useTranslations("admin.overview");
  return (
    <ChartCard
      id={`round-${round}`}
      title={t("progress", { round: t(`rounds.${round}`) })}
      hint={status.total === 0 ? t("nobodyInterview") : <ResultsLine status={status} />}
    >
      {status.total > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:gap-4">
          {departments.map((department) => (
            <DepartmentRing key={department} department={department} count={counts[department]} />
          ))}
        </ul>
      )}
    </ChartCard>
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

type Department = (typeof departments)[number];

/** The ring shows one thing: the share that is decided. The number inside is how many still wait. */
function DepartmentRing({ department, count }: { department: Department; count: RoundCount[Department] }) {
  const t = useTranslations("admin.overview");
  const tDept = useTranslations("department");
  const decided = count.approved + count.rejected;
  const total = decided + count.pending;

  return (
    <li className="flex min-w-0 flex-col items-center gap-2 text-center">
      <div className="relative aspect-square w-full max-w-32">
        <svg aria-hidden viewBox="0 0 100 100" className="size-full -rotate-90" fill="none" strokeWidth="10">
          <circle cx="50" cy="50" r="44" className="stroke-muted" />
          {decided > 0 && (
            <circle cx="50" cy="50" r="44" className="stroke-(--chart-2)" pathLength={100} strokeDasharray={`${(decided / total) * 100} 100`} />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {total > 0 && count.pending === 0 ? (
            <>
              <CheckCircle className="size-7 text-status-approved-fg" weight="fill" aria-hidden />
              <span className="text-sm">{t("ring.done")}</span>
            </>
          ) : (
            <>
              <span className="tabular text-2xl leading-tight font-bold">{count.pending}</span>
              <span className="text-sm text-muted-foreground">{t("ring.waiting")}</span>
            </>
          )}
        </div>
      </div>
      <h3 translate="no" className="font-semibold">
        {tDept(department)}
      </h3>
      <p className="tabular text-sm text-muted-foreground">
        {total === 0 ? t("departmentEmpty") : t("departmentDecided", { approved: count.approved, rejected: count.rejected })}
      </p>
    </li>
  );
}
