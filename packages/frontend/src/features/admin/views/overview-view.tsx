"use client";

import { useLocale, useTranslations } from "next-intl";
import { Tray } from "@phosphor-icons/react";
import { formatDate } from "@/shared/lib/format";
import { Skeleton } from "@/shared/ui/skeleton";
import { AdminOnly } from "../components/admin-only";
import { LoadError } from "@/shared/components/load-error";
import { NextDates } from "../components/next-dates";
import { OverviewAlerts, SignatureReminder } from "../components/overview-alerts";
import { PageBand } from "@/shared/components/page-band";
import { PageMessage } from "@/shared/components/page-message";
import { RoundProgress } from "../components/round-progress";
import { useOverview } from "../hooks/use-overview";
import type { Overview as OverviewData } from "../models/overview";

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
              {overview.applications > 0 && (
                <p className="tabular text-md text-muted-foreground">
                  {t("outcomes", { applications: overview.applications, ...overview.outcomes })}
                </p>
              )}
            </>
          )}
        </div>
      </PageBand>

      <div className="mt-4 flex flex-col gap-4 px-4 md:px-8">
        {state.status === "loading" && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t("loading")}</span>
            <div aria-hidden className="grid gap-2 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
              <Skeleton className="h-96 rounded-box" />
              <Skeleton className="h-64 rounded-box" />
            </div>
          </div>
        )}

        {state.status === "error" && <LoadError failure={state.failure} onRetry={retry} />}

        {state.status === "ready" && overview && (
          <>
            <OverviewAlerts problems={state.data.problems} />
            {state.data.noOfficers && <SignatureReminder />}
            <div className="glass-table grid items-start gap-2 rounded-box border p-1.5 md:p-2 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
              {overview.applications === 0 ? (
                <PageMessage Icon={Tray} title={t("noApplications.title")} hint={t("noApplications.hint")} />
              ) : (
                <div className="flex min-w-0 flex-col gap-2">
                  {state.data.rounds.map((status) => (
                    <RoundProgress key={status.round} round={status.round} counts={overview.rounds[status.round]} status={status} />
                  ))}
                </div>
              )}
              <NextDates dates={overview.nextDates} />
            </div>
          </>
        )}
      </div>
    </div>
  );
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
