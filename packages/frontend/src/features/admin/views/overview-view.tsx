"use client";

import { useLocale, useTranslations } from "next-intl";
import { Tray } from "@phosphor-icons/react";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { Skeleton } from "@/shared/ui/skeleton";
import { AdminOnly } from "../components/admin-only";
import { LoadError } from "@/shared/components/load-error";
import { ApplicationsChart } from "../components/applications-chart";
import { DepartmentChoiceChart } from "../components/department-choice-chart";
import { NextDates } from "../components/next-dates";
import { OverviewAlerts, SignatureReminder } from "../components/overview-alerts";
import { PageBand } from "@/shared/components/page-band";
import { PageMessage } from "@/shared/components/page-message";
import { OverviewNumbers } from "../components/overview-numbers";
import { PeopleDonut } from "../components/people-donut";
import { RoundProgress } from "../components/round-progress";
import { useOverview } from "../hooks/use-overview";
import type { Overview as OverviewData } from "../models/overview";
import type { RoundStatus } from "../models/rounds";

// /admin/overview (docs/spec/SPEC-admin-settings.md): is registration open, who still has to decide, what is next.
export function OverviewView() {
  return (
    <AdminOnly>
      <Overview />
    </AdminOnly>
  );
}

function Overview() {
  const t = useTranslations("admin.overview");
  const { state, retry } = useOverview();
  const overview = state.status === "ready" ? state.data.overview : null;

  return (
    <div className="pb-12">
      <PageBand title={t("title")}>
        {/* Two lines are kept free while loading, so the page does not jump when the numbers arrive. */}
        <div className="flex min-h-14 flex-col gap-1">
          {overview && (
            <>
              <p className="text-lg">
                <RegistrationSentence overview={overview} />
              </p>
              <NextSentence next={overview.nextDates.find(({ key }) => key !== "starts" && key !== "ends")} />
            </>
          )}
        </div>
      </PageBand>

      <div className="mt-4 flex flex-col gap-4 px-4 md:px-8">
        {state.status === "loading" && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t("loading")}</span>
            <div aria-hidden className="grid gap-2 lg:grid-cols-12">
              <Skeleton className="h-24 rounded-box lg:col-span-12" />
              <Skeleton className="h-80 rounded-box lg:col-span-7" />
              <Skeleton className="h-80 rounded-box lg:col-span-5" />
            </div>
          </div>
        )}

        {state.status === "error" && <LoadError failure={state.failure} onRetry={retry} />}

        {state.status === "ready" && overview && (
          <>
            <OverviewAlerts problems={state.data.problems} />
            {state.data.noOfficers && <SignatureReminder />}
            {overview.applications === 0 ? (
              <div className="glass-table grid items-start gap-2 rounded-box border p-1.5 md:p-2 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
                <PageMessage Icon={Tray} title={t("noApplications.title")} hint={t("noApplications.hint")} />
                <NextDates dates={overview.nextDates} />
              </div>
            ) : (
              <Charts overview={overview} rounds={state.data.rounds} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** First what to do, then the charts. Every chart answers one question. */
function Charts({ overview, rounds }: { overview: OverviewData; rounds: RoundStatus[] }) {
  const waiting = { cv: 0, interview: 0 };
  for (const { round, undecided } of rounds) waiting[round] = undecided;
  return (
    <div className="flex flex-col gap-2">
      <OverviewNumbers applications={overview.applications} waiting={waiting} accepted={overview.outcomes.accepted} />
      <div className="grid gap-2 lg:grid-cols-12">
        <ApplicationsChart overview={overview} className="lg:col-span-7" />
        <PeopleDonut overview={overview} waitingCv={waiting.cv} className="lg:col-span-5" />
      </div>
      <div className="grid gap-2 lg:grid-cols-2">
        {rounds.map((status) => (
          <RoundProgress key={status.round} round={status.round} counts={overview.rounds[status.round]} status={status} />
        ))}
      </div>
      <div className="grid gap-2 lg:grid-cols-12">
        <DepartmentChoiceChart counts={overview.rounds.cv} className="lg:col-span-5" />
        <div className="grid lg:col-span-7">
          <NextDates dates={overview.nextDates} />
        </div>
      </div>
    </div>
  );
}

/** The next result or deadline, at the top, because the full list is at the end. The line above it has the registration dates. */
function NextSentence({ next }: { next?: OverviewData["nextDates"][number] }) {
  const t = useTranslations("admin.overview.dates");
  const locale = useLocale();
  if (!next) return null;
  const date = next.at ? formatDateTime(next.at, locale) : formatDate(next.date, locale);
  return <p className="tabular text-md text-muted-foreground">{t("next", { name: t(`names.${next.key}`), date })}</p>;
}

/** Whether people can apply now. "closed" can mean two things: switched off by Admin, or the last day is over. */
function RegistrationSentence({ overview }: { overview: OverviewData }) {
  const t = useTranslations("admin.overview.registration");
  const locale = useLocale();
  const { state, starts, ends } = overview.registration;
  const lastDayAhead = overview.nextDates.some(({ key }) => key === "ends");
  const sentence = state !== "closed" ? state : lastDayAhead ? "switchedOff" : "ended";
  return t(sentence, { starts: formatDate(starts, locale), ends: formatDate(ends, locale) });
}
