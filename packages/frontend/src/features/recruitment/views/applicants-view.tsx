"use client";

import { MemberSignIn } from "@/shared/components/member-sign-in";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { CheckCircle, Tray } from "@phosphor-icons/react";
import { ApplicantDetailSheet } from "../components/applicant-detail-sheet";
import { ApplicantList } from "../components/applicant-list";
import { ApplicantTable } from "../components/applicant-table";
import { DepartmentSplit } from "../components/department-split";
import { ListMessage, ListSkeleton } from "../components/list-state";
import { RejectDialog, type RejectTarget } from "../components/reject-dialog";
import { RoundNotice } from "../components/round-notice";
import type { ReviewControls } from "../components/review-sections";
import { Tabs, TabsList, TabsTrigger, TabCount } from "@/shared/ui/tabs";
import { departmentCounts, forView, viewCounts, type ListView } from "../applicant-status";
import { useApplicants } from "../hooks/use-applicants";
import { useRounds } from "../hooks/use-rounds";
import { saveDecision, type DecisionChange } from "../services/recruitment-service";
import { useStaff } from "@/shared/hooks/use-staff";
import { scopeOf } from "../models/staff";
import { inRound, scopeToDepartment, type ApplicantSummary, type Department, type RoundName } from "../models/applicant";

// The recruitment desk on real data (tracker task 1, tasks/plan.md). The server decides which applicants
// this account may see; the page shows them. Decisions are not part of this step (they come with the
// CV-decision task), so statuses are read-only and the decision controls are not rendered. The detail panel
// loads the full record for ?applicant=<id> on its own.
const NONE: ApplicantSummary[] = [];

export function ApplicantsView() {
  const t = useTranslations("applicants");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tDept = useTranslations("department");
  const { state: listState, retry, applyReview } = useApplicants();
  const { rounds, reload: reloadRounds } = useRounds();
  const [rejectTarget, setRejectTarget] = useState<(RejectTarget & { round: RoundName }) | null>(null);
  const me = useStaff();
  // Wait for both answers, so a manager never sees every department for a moment.
  const state =
    listState.status === "ready" && me.status === "loading"
      ? ({ status: "loading" } as const)
      : listState.status === "ready" && me.status === "error"
        ? ({ status: "error", failure: me.failure } as const)
        : listState;
  const scope = me.status === "ready" ? scopeOf(me.staff) : null;
  const only = scope ? [scope] : undefined;

  // The round on show lives in the address too (?round=interview). The interview lists only the applicants
  // that reached it; every count, tab and bar below works on that round's decisions.
  const round: RoundName = searchParams.get("round") === "interview" ? "interview" : "cv";
  const everyone = state.status === "ready" ? state.applicants : NONE;
  const applicants = everyone.flatMap((a) => {
    const inThisRound = inRound(a, round);
    return inThisRound ? [scopeToDepartment(inThisRound, scope)] : [];
  });

  // The open record lives in the address (?applicant=<id>), so it can be shared and Back closes it.
  const selectedId = searchParams.get("applicant");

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

  function changeRound(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "cv") params.delete("round");
    else params.set("round", next);
    params.delete("view");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  // Saving a decision: the server answers with the applicant's decisions, which replace the old ones here.
  async function decide(id: string, on: RoundName, department: Department, change: DecisionChange): Promise<boolean> {
    try {
      applyReview(id, await saveDecision(id, on, department, change));
      reloadRounds();
      return true;
    } catch {
      toast.error(t("decision.saveFailed"));
      return false;
    }
  }

  const statusOf = (id: string, on: RoundName, department: Department) => {
    const a = everyone.find((x) => x.id === id);
    return (on === "cv" ? a?.decisions : a?.interview.decisions)?.[department]?.status ?? "pending";
  };

  // Approve acts at once and offers Undo; Reject asks first (it names the consequence).
  async function approve(id: string, on: RoundName, department: Department) {
    const previous = statusOf(id, on, department);
    if (!(await decide(id, on, department, { status: "approved" }))) return;
    toast.success(t("toast.approved", { department: tDept(department) }), {
      action: {
        label: t("toast.undo"),
        onClick: async () => {
          if (await decide(id, on, department, { status: previous === "pending" ? null : previous }))
            toast(t("toast.undone", { department: tDept(department) }));
        },
      },
    });
  }

  // Focus after the confirm dialog: the button that opened it if it is still there (Cancel), else the panel's
  // title, else the applicant's row. Never the page body.
  const rejectOpener = useRef<{ element: Element | null; id: string }>({ element: null, id: "" });
  function returnFocusAfterReject(event: Event) {
    const { element, id } = rejectOpener.current;
    const visible = (selector: string) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).find((el) => el.offsetParent !== null);
    const target =
      element instanceof HTMLElement && element.isConnected && element.matches("button")
        ? element
        : (visible('[role="dialog"] [data-slot="sheet-title"]') ?? visible(`[data-applicant-id="${id}"]`));
    if (!target) return;
    event.preventDefault();
    target.focus();
  }

  function requestReject(id: string, on: RoundName, department: Department) {
    rejectOpener.current = { element: document.activeElement, id };
    const found = everyone.find((a) => a.id === id);
    const applicant = found && inRound(found, on);
    if (applicant) setRejectTarget({ applicant, department, round: on, othersHidden: scope !== null });
  }

  async function confirmReject(target: RejectTarget & { round: RoundName }) {
    setRejectTarget(null);
    if (await decide(target.applicant.id, target.round, target.department, { status: "rejected" }))
      toast.success(t("toast.rejected", { department: tDept(target.department) }));
  }

  const lastOpenedId = useRef<string | null>(null);
  useEffect(() => {
    if (selectedId) lastOpenedId.current = selectedId;
  }, [selectedId]);

  // The list row already knows the CV's size; the record itself does not carry it.
  const selectedCvBytes = applicants.find((a) => a.id === selectedId)?.cv.sizeBytes ?? null;

  const selectedSummary = everyone.find((a) => a.id === selectedId);
  const reviewControls: ReviewControls | null = selectedSummary
    ? {
        summary: scopeToDepartment(selectedSummary, scope),
        scope,
        notes: {},
        sentRounds: (rounds?.rounds ?? []).filter((r) => r.state === "sent").map((r) => r.round),
        onApprove: (on, department) => void approve(selectedSummary.id, on, department),
        onReject: (on, department) => requestReject(selectedSummary.id, on, department),
        onReset: (on, department) => void decide(selectedSummary.id, on, department, { status: null }),
        onSaveNote: (department, note) => decide(selectedSummary.id, "interview", department, { note }),
      }
    : null;

  function close() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("applicant");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  // Back to the row that opened the panel. Table and phone list both render the button (one is hidden by CSS),
  // so focus the one that is visible.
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

  function open(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("applicant", id);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  if (state.status === "error" && state.failure === "signin") return <MemberSignIn />;

  return (
    <div className="pb-12">
      {/* The page band (SPEC-recruitment-desk.md, "Design decisions"): a navy tile like the navigation bar.
          Words and the list filter on the left, where the round stands per department on the right. */}
      <header className="px-4 md:px-8">
        <div className="surface-tile grid gap-8 rounded-box border p-4 sm:p-5 md:p-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
          <div className="flex min-w-0 flex-col gap-2">
            <p className="animate-rise text-sm font-medium text-muted-foreground">{t(`rounds.${round}`)}</p>
            <h1 className="animate-rise text-2xl font-bold" style={{ "--i": 1 } as React.CSSProperties}>
              {t("title")}
            </h1>
            <p className="animate-rise max-w-[52ch] text-md text-muted-foreground" style={{ "--i": 2 } as React.CSSProperties}>
              {t("description")}
            </p>
            <Tabs value={round} onValueChange={changeRound} className="animate-rise mt-4" style={{ "--i": 3 } as React.CSSProperties}>
              <TabsList aria-label={t("rounds.label")} indicatorClassName="bg-foreground" className="rounded-full p-1">
                {(["cv", "interview"] as const).map((key) => (
                  <TabsTrigger key={key} value={key} className="px-3.5 data-[state=active]:bg-foreground data-[state=active]:text-background">
                    {t(`rounds.${key}`)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Tabs
              value={view}
              onValueChange={changeView}
              className="animate-rise mt-3 lg:mt-auto lg:pt-6"
              style={{ "--i": 3 } as React.CSSProperties}
            >
              <TabsList aria-label={t("tabs.label")} indicatorClassName="bg-foreground"
                // Never a scroll container: the bar is at most about 440px wide and its column is never narrower than
                // that from 640px up, so a scrollbar could only come from a 1px overflow (a wider count badge).
                // Narrow screens wrap the row instead (Vietnamese labels are long), so the track takes container corners.
                className="flex-wrap gap-0.5 overflow-visible rounded-box p-1.5 sm:gap-1 sm:rounded-full sm:p-1"
              >
                {(["all", "waiting", "decided"] as const).map((key) => (
                  <TabsTrigger key={key} value={key} className="gap-1 px-2 data-[state=active]:bg-foreground data-[state=active]:text-background sm:gap-2 sm:px-3.5">
                    {t(`tabs.${key}`)}
                    {state.status === "ready" && (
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
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          <div className="animate-rise min-w-0 lg:border-l lg:pl-12" style={{ "--i": 2 } as React.CSSProperties}>
            {/* No bars until the list has loaded: "0 applicants" would be wrong while loading or after an error. */}
            {state.status === "ready" && <DepartmentSplit counts={perDepartment} only={only} />}
          </div>
        </div>
      </header>

      {me.status === "ready" && (
        <div className="px-4 md:px-8">
          <RoundNotice status={rounds?.rounds.find((r) => r.round === round)} asAdmin={scope === null} />
        </div>
      )}

      <div key={`${round}-${view}`} className="mt-4 px-4 md:px-8">
        {state.status === "loading" && <ListSkeleton />}

        {state.status === "error" && <ListMessage failure={state.failure} onRetry={retry} />}

        {state.status === "ready" &&
          (shown.length === 0 ? (
            <div role="status" className="flex flex-col items-center gap-3 rounded-box border border-dashed py-16 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-accent text-link">
                {view === "waiting" ? <CheckCircle className="size-7" weight="fill" aria-hidden /> : <Tray className="size-7" weight="fill" aria-hidden />}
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
                  only={only}
                  selectedId={selectedId}
                  justChanged={null}
                  onOpen={open}
                  onApprove={(id, department) => void approve(id, round, department)}
                  onReject={(id, department) => requestReject(id, round, department)}
                />
              </div>
              <div className="md:hidden">
                <ApplicantList applicants={shown} selectedId={selectedId} justChanged={null} onOpen={open} />
              </div>
            </div>
          ))}

        {state.status === "ready" && state.total > state.applicants.length && (
          <p role="note" className="mt-3 text-sm text-muted-foreground">
            {t("truncated", { shown: state.applicants.length, total: state.total })}
          </p>
        )}
      </div>

      <ApplicantDetailSheet id={selectedId} cvBytes={selectedCvBytes} scope={scope} review={reviewControls} onClose={close} onCloseAutoFocus={returnFocusToRow} />
      <RejectDialog target={rejectTarget} onCancel={() => setRejectTarget(null)} onCloseAutoFocus={returnFocusAfterReject} onConfirm={(target) => void confirmReject(target as RejectTarget & { round: RoundName })} />
    </div>
  );
}
