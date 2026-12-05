"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle, Info } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ApplicantDetailSheet } from "../components/applicant-detail-sheet";
import { ApplicantList } from "../components/applicant-list";
import { ApplicantTable } from "../components/applicant-table";
import { DepartmentSplit } from "../components/department-split";
import { RejectDialog, type RejectTarget } from "../components/reject-dialog";
import { Tabs, TabsList, TabsTrigger, TabCount } from "@/shared/ui/tabs";
import { departmentCounts, forView, viewCounts, type ListView } from "../applicant-status";
import { sampleApplicants, type Applicant, type Decision, type Department } from "../sample-applicants";

// Week 1, UI only: decisions live in component state and reset on reload.
// Later a hook and a service replace the local state (SPEC-recruitment-desk.md).
const TODAY = "2026-12-04";
const SETTLE_MS = 900; // how long a just-changed row keeps its "settle" and "flash" classes (flash runs 800ms)

export function ApplicantsView() {
  const t = useTranslations("applicants");
  const tDept = useTranslations("department");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [applicants, setApplicants] = useState<Applicant[]>(sampleApplicants);
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null);
  const [justChanged, setJustChanged] = useState<string | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastOpenedId = useRef<string | null>(null);

  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  // The open record lives in the address (?applicant=<id>), so it can be shared and Back closes it.
  const selectedId = searchParams.get("applicant");
  const selected = applicants.find((a) => a.id === selectedId) ?? null;

  // The list view lives in the address too (?view=waiting), so a filtered list can be shared.
  const rawView = searchParams.get("view");
  const view: ListView = rawView === "waiting" || rawView === "decided" ? rawView : "all";
  const counts = viewCounts(applicants);
  const perDepartment = departmentCounts(applicants);
  const shown = forView(applicants, view);

  function changeView(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("view");
    else params.set("view", next);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  useEffect(() => {
    if (selectedId) lastOpenedId.current = selectedId;
  }, [selectedId]);

  function open(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("applicant", id);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function close() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("applicant");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  // Back to the row that opened the panel. Table and phone list both render the button
  // (one is hidden by CSS), so focus the one that is visible.
  function returnFocusToRow(event: Event) {
    const id = lastOpenedId.current;
    if (!id) return;
    const target = Array.from(document.querySelectorAll<HTMLElement>(`[data-applicant-id="${id}"]`)).find(
      (el) => el.offsetParent !== null,
    );
    if (target) {
      event.preventDefault();
      target.focus();
    }
  }

  function setDecision(id: string, department: Department, decision: Decision) {
    setApplicants((list) =>
      list.map((a) => (a.id === id ? { ...a, decisions: { ...a.decisions, [department]: decision } } : a)),
    );
    setJustChanged(`${id}:${department}`);
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setJustChanged(null), SETTLE_MS);
  }

  // Shared by the table's status menu and the panel's decision blocks.
  function approve(id: string, department: Department) {
    const applicant = applicants.find((a) => a.id === id);
    if (!applicant) return;
    const previous = applicant.decisions[department];
    const name = tDept(department);
    setDecision(id, department, { status: "approved", decidedBy: "admin", decidedOn: TODAY });
    toast.success(t("toast.approved", { department: name }), {
      action: {
        label: t("toast.undo"),
        onClick: () => {
          if (previous) setDecision(id, department, previous);
          toast(t("toast.undone", { department: name }));
        },
      },
    });
  }

  // Where Reject was chosen, so focus can return there; the control may be gone once the decision is made.
  const rejectOrigin = useRef<"table" | "panel">("panel");

  function requestReject(id: string, department: Department, origin: "table" | "panel") {
    const applicant = applicants.find((a) => a.id === id);
    if (!applicant) return;
    rejectOrigin.current = origin;
    setRejectTarget({ applicant, department });
  }

  // After the confirm dialog: back to the status menu if it still exists (Cancel), else to the row (table) or
  // to the panel's title (panel), never to the page body. In the panel a Cancel keeps the default: the Reject
  // button that opened the dialog is still there.
  function returnFocusAfterReject(event: Event) {
    const target = lastRejectTarget.current;
    if (!target) return;
    const visible = (selector: string) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).find((el) => el.offsetParent !== null);
    const stillPending =
      applicants.find((a) => a.id === target.applicant.id)?.decisions[target.department]?.status === "pending";
    const next =
      rejectOrigin.current === "table"
        ? (visible(`[data-status-menu="${target.applicant.id}:${target.department}"]`) ??
          visible(`[data-applicant-id="${target.applicant.id}"]`))
        : stillPending
          ? null
          : visible('[role="dialog"] [data-slot="sheet-title"]');
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
  const lastRejectTarget = useRef<RejectTarget | null>(null);
  useEffect(() => {
    if (rejectTarget) lastRejectTarget.current = rejectTarget;
  }, [rejectTarget]);

  function confirmReject({ applicant, department }: RejectTarget) {
    setDecision(applicant.id, department, { status: "rejected", decidedBy: "admin", decidedOn: TODAY });
    setRejectTarget(null);
    toast.success(t("toast.rejected", { department: tDept(department) }));
  }

  return (
    <div className="pb-12">
      {/* The page band (SPEC-recruitment-desk.md, "Design decisions"): a navy tile like the navigation bar.
          Words and the list filter on the left, where the round stands per department on the right. */}
      <header className="px-4 md:px-8">
        <div className="surface-tile grid gap-8 rounded-box border p-4 sm:p-5 md:p-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
          <div className="flex min-w-0 flex-col gap-2">
            <p className="animate-rise text-sm font-medium text-muted-foreground">{t("round")}</p>
            <h1 className="animate-rise text-2xl font-bold" style={{ "--i": 1 } as React.CSSProperties}>
              {t("title")}
            </h1>
            <p className="animate-rise max-w-[52ch] text-md text-muted-foreground" style={{ "--i": 2 } as React.CSSProperties}>
              {t("description")}
            </p>
            <Tabs
              value={view}
              onValueChange={changeView}
              className="animate-rise mt-4 lg:mt-auto lg:pt-6"
              style={{ "--i": 3 } as React.CSSProperties}
            >
              <TabsList aria-label={t("tabs.label")} indicatorClassName="bg-foreground"
                // phones: the row may wrap (Vietnamese labels are long), so the track takes container corners
                className="flex-wrap gap-0.5 overflow-visible rounded-box p-1.5 sm:flex-nowrap sm:gap-1 sm:overflow-x-auto sm:rounded-full sm:p-1"
              >
                {(["all", "waiting", "decided"] as const).map((key) => (
                  <TabsTrigger key={key} value={key} className="gap-1 px-2 data-[state=active]:bg-foreground data-[state=active]:text-background sm:gap-2 sm:px-3.5">
                    {t(`tabs.${key}`)}
                    <TabCount
                      key={counts[key]}
                      className={
                        key === "waiting" && counts.waiting > 0
                          ? "animate-settle min-w-5 px-1 sm:min-w-6 sm:px-1.5 border-transparent bg-on-tile-pending font-semibold text-tile group-data-[state=active]/trigger:text-tile"
                          : "animate-settle min-w-5 px-1 sm:min-w-6 sm:px-1.5 group-data-[state=active]/trigger:border-background/30 group-data-[state=active]/trigger:text-background"
                      }
                    >
                      {counts[key]}
                    </TabCount>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          <div className="animate-rise min-w-0 lg:border-l lg:pl-12" style={{ "--i": 2 } as React.CSSProperties}>
            <DepartmentSplit counts={perDepartment} />
          </div>
        </div>

        <p
          role="note"
          className="animate-rise mt-4 flex items-start gap-2 rounded-box border bg-accent px-4 py-2.5 text-sm text-accent-foreground"
          style={{ "--i": 4 } as React.CSSProperties}
        >
          <Info className="mt-0.5 size-4 shrink-0" weight="bold" aria-hidden />
          {t("sampleBanner")}
        </p>
      </header>

      <div key={view} className="mt-4 px-4 md:px-8">
        {shown.length === 0 ? (
          <div role="status" className="flex flex-col items-center gap-3 rounded-box border border-dashed py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-accent text-link">
              <CheckCircle className="size-7" weight="fill" aria-hidden />
            </span>
            <p className="text-lg font-semibold">{t(`empty.${view}`)}</p>
          </div>
        ) : (
          // One frosted panel behind the whole list (THEME, "Glass layers"). It is the container the table's
          // column rules measure, so it carries @container.
          <div className="glass-table @container rounded-box border p-1.5 md:p-2">
            <div className="hidden md:block">
              <ApplicantTable
                applicants={shown}
                perDepartment={perDepartment}
                selectedId={selectedId}
                justChanged={justChanged}
                onOpen={open}
                onApprove={approve}
                onReject={(id, department) => requestReject(id, department, "table")}
              />
            </div>
            <div className="md:hidden">
              <ApplicantList applicants={shown} selectedId={selectedId} justChanged={justChanged} onOpen={open} />
            </div>
          </div>
        )}
      </div>

      <ApplicantDetailSheet
        applicant={selected}
        justChanged={justChanged}
        onClose={close}
        onCloseAutoFocus={returnFocusToRow}
        onApprove={(department) => selected && approve(selected.id, department)}
        onReject={(department) => selected && requestReject(selected.id, department, "panel")}
      />

      <RejectDialog
        target={rejectTarget}
        onCancel={() => setRejectTarget(null)}
        onConfirm={confirmReject}
        onCloseAutoFocus={returnFocusAfterReject}
      />
    </div>
  );
}
