"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/shared/ui/skeleton";
import { AdminOnly } from "../components/admin-only";
import { LeaveDialog } from "../components/leave-dialog";
import { LoadError } from "@/shared/components/load-error";
import { PageBand } from "@/shared/components/page-band";
import { RetentionSection } from "../components/retention-section";
import { SectionList } from "../components/section-list";
import { SettingsForms } from "../components/settings-forms";
import { useSemesterSettings } from "../hooks/use-semester-settings";
import { useUnsavedWarning } from "../hooks/use-unsaved-warning";
import type { SectionName } from "../models/settings-form";

// /admin/settings (docs/spec/SPEC-admin-settings.md): every date of the current semester, one section at a time.
export function SettingsView() {
  return (
    <AdminOnly>
      <Settings />
    </AdminOnly>
  );
}

function Settings() {
  const t = useTranslations("admin.settings");
  const { state, retry, locked, onSaved, onRefused, retention } = useSemesterSettings();
  const [unsaved, setUnsaved] = useState<SectionName[]>([]);
  const leaving = useUnsavedWarning(unsaved.length > 0);

  const onUnsaved = useCallback((section: SectionName, isUnsaved: boolean) => {
    setUnsaved((current) => [...current.filter((name) => name !== section), ...(isUnsaved ? [section] : [])]);
  }, []);

  // A link such as /admin/settings#results names a section that exists only after the data arrived, so the browser
  // cannot jump to it by itself.
  const ready = state.status === "ready";
  useEffect(() => {
    if (ready) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  return (
    <div className="pb-12">
      <PageBand title={t("title")}>
        <p className="max-w-[70ch] text-md text-muted-foreground">{t("description")}</p>
      </PageBand>

      <div className="mt-4 px-4 md:px-8">
        {state.status === "loading" && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t("loading")}</span>
            <div aria-hidden className="flex flex-col gap-2 lg:ml-60">
              <Skeleton className="h-96 rounded-box" />
              <Skeleton className="h-56 rounded-box" />
            </div>
          </div>
        )}
        {state.status === "error" && <LoadError failure={state.failure} onRetry={retry} />}
        {state.status === "ready" && (
          <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <SectionList unsaved={unsaved} />
            <div className="glass-table flex min-w-0 flex-col gap-2 rounded-box border p-1.5 md:p-2">
              <SettingsForms semester={state.data} locked={locked} onSaved={onSaved} onRefused={onRefused} onUnsaved={onUnsaved} />
              <RetentionSection state={retention.state} onReload={retention.reload} onRetry={retention.retry} />
            </div>
          </div>
        )}
      </div>
      <LeaveDialog open={leaving.asking} onStay={leaving.stay} onLeave={leaving.leave} onCloseAutoFocus={leaving.returnFocus} />
    </div>
  );
}
