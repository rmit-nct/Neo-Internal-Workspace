"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarDots, Plus, WarningCircle } from "@phosphor-icons/react";
import { toast } from "sonner";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { PageMessage } from "@/shared/components/page-message";
import { useResource } from "@/shared/hooks/use-resource";
import { useStaff } from "@/shared/hooks/use-staff";
import { ApiError } from "@/shared/lib/api";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { StatusDialog, type StatusChange } from "../components/status-dialog";
import { WorkshopCard, type WorkshopActions } from "../components/workshop-card";
import { WorkshopFormSheet } from "../components/workshop-form-sheet";
import { isAnnounced, isPast, type Workshop } from "../models/workshop";
import { cancelWorkshop, deleteWorkshop, fetchWorkshops, publishWorkshop, resendWorkshopEmails, takeBackWorkshop } from "../services/workshops-service";

const EMAIL_CHECK_MS = 5000;

// No Figma frame: built like the Projects page. Everyone sees the published schedule, Admin and the Tech Manager
// also get drafts and actions. The server decides both again.
export function WorkshopsView() {
  const t = useTranslations("workshops");
  const { state, reload } = useResource(fetchWorkshops);
  const me = useStaff();
  const canManage = me.status === "ready" && (me.staff.role === "admin" || (me.staff.role === "manager" && me.staff.dept === "tech"));
  const [form, setForm] = useState<{ open: boolean; workshop?: Workshop }>({ open: false });
  const [change, setChange] = useState<StatusChange | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null); // gets the focus back
  const heading = useRef<HTMLHeadingElement>(null);

  // While emails go out, look again until none is waiting.
  const sending = state.status === "ready" && state.data.some((workshop) => (workshop.emails?.waiting ?? 0) > 0);
  useEffect(() => {
    if (!sending) return;
    const timer = setInterval(reload, EMAIL_CHECK_MS);
    return () => clearInterval(timer);
  }, [sending, reload]);

  if (state.status === "error" && state.failure === "signin") return <MemberSignIn />;

  async function run(action: () => Promise<void>, done: string) {
    try {
      await action();
      toast.success(done);
    } catch (error) {
      const failure = !(error instanceof ApiError) ? "failed" : error.status === 409 || error.status === 404 ? "refused" : error.failure;
      toast.error(t(`actionError.${failure === "notFound" ? "refused" : failure}`));
    }
    reload();
  }

  const open = (button: HTMLButtonElement, workshop?: Workshop) => {
    opener.current = button;
    setForm({ open: true, workshop });
  };
  const ask = (button: HTMLButtonElement, workshop: Workshop, to: StatusChange["to"]) => {
    opener.current = button;
    setChange({ id: workshop.id, title: workshop.title, to, announced: isAnnounced(workshop) });
  };
  const actionsFor = (workshop: Workshop): WorkshopActions | undefined =>
    canManage
      ? {
          onEdit: (button) => open(button, workshop),
          onPublish: (button) => ask(button, workshop, "published"),
          onTakeBack: (button) => ask(button, workshop, "draft"),
          onCancel: (button) => ask(button, workshop, "cancelled"),
          onDelete: (button) => ask(button, workshop, "deleted"),
          onResend: () => void run(() => resendWorkshopEmails(workshop.id), t("emails.retrying")),
        }
      : undefined;

  return (
    <div className="px-4 pb-12 md:px-8">
      <header className="surface-tile flex flex-col gap-6 rounded-box border p-4 sm:p-5 md:flex-row md:items-end md:justify-between md:p-8">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-sm font-medium text-muted-foreground">{t("semester")}</p>
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">{t("title")}</h1>
          <p className="max-w-[52ch] text-md text-muted-foreground">{t(canManage ? "descriptionManager" : "description")}</p>
        </div>
        {canManage && state.status === "ready" && (
          <Button size="lg" className="bg-foreground text-background hover:bg-foreground/90" onClick={(event) => open(event.currentTarget)}>
            <Plus aria-hidden />
            {t("create")}
          </Button>
        )}
      </header>

      <div className="mt-4">
        {state.status === "loading" && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t("loading")}</span>
            <div aria-hidden className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-52 rounded-box" />)}
            </div>
          </div>
        )}
        {state.status === "error" && (
          <PageMessage role="alert" Icon={WarningCircle} title={t("error.title")} hint={t(state.failure === "rateLimited" ? "error.rateLimited" : "error.hint")}>
            <Button variant="outline" onClick={reload}>{t("retry")}</Button>
          </PageMessage>
        )}
        {state.status === "ready" &&
          (state.data.length === 0 ? (
            <PageMessage Icon={CalendarDots} title={t("empty.title")} hint={t(canManage ? "empty.manager" : "empty.member")} />
          ) : (
            <Schedule workshops={state.data} actionsFor={actionsFor} />
          ))}
      </div>

      {canManage && (
        <>
          <WorkshopFormSheet
            workshop={form.workshop}
            open={form.open}
            onOpenChange={(next) => setForm((current) => ({ ...current, open: next }))}
            onSaved={reload}
            returnFocus={opener}
          />
          <StatusDialog
            change={change}
            onCancel={() => setChange(null)}
            onConfirm={({ id, title, to }, notify) => {
              setChange(null);
              if (to === "published") void run(() => publishWorkshop(id, notify), t("publishDialog.done", { title }));
              if (to === "draft") void run(() => takeBackWorkshop(id), t("takeBackDialog.done", { title }));
              if (to === "cancelled") void run(() => cancelWorkshop(id), t("cancelDialog.done", { title }));
              if (to === "deleted") void run(() => deleteWorkshop(id), t("deleteDialog.done", { title }));
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              // The button goes away once the status has changed.
              (opener.current?.isConnected ? opener.current : heading.current)?.focus();
            }}
          />
        </>
      )}
    </div>
  );
}

function Schedule({ workshops, actionsFor }: { workshops: Workshop[]; actionsFor: (workshop: Workshop) => WorkshopActions | undefined }) {
  const t = useTranslations("workshops");
  const now = Date.now();
  const upcoming = workshops.filter((workshop) => !isPast(workshop, now));
  const past = workshops.filter((workshop) => isPast(workshop, now)).reverse(); // latest first
  const cards = (items: Workshop[]) => (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((workshop) => <WorkshopCard key={workshop.id} workshop={workshop} now={now} actions={actionsFor(workshop)} />)}
    </ul>
  );
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">{t("upcoming")}</h2>
        {upcoming.length > 0 ? cards(upcoming) : <p className="text-muted-foreground">{t("noUpcoming")}</p>}
      </section>
      {past.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">{t("past")}</h2>
          {cards(past)}
        </section>
      )}
    </div>
  );
}
