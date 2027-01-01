"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PencilSimple, Trash, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ApiError } from "@/shared/lib/api";
import { formatDateTime } from "@/shared/lib/format";
import { statusWord, toneEdge } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/shared/ui/sheet";
import { isOverdue, itemsOf, stepsFor, type NewItem, type Step, type Task, type TaskItem } from "../models/task";
import { addItem, fileHref, removeItem } from "../services/tasks-service";
import { ItemList, ItemPicker } from "./task-items";
import { TaskStatus } from "./task-status";

type Props = {
  projectId: string;
  projectName: string;
  /** Null while closed. */
  task: Task | null;
  assignee: string | null;
  isLead: boolean;
  busy: boolean;
  onClose: () => void;
  onStep: (task: Task, step: Step) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onChanged: () => void;
  onCloseAutoFocus: (event: Event) => void;
};

// Figma T04 to T10: one task, its evidence, and the next step for whoever is looking.
export function TaskSheet({ task, onClose, onCloseAutoFocus, ...rest }: Props) {
  return (
    <Sheet open={task !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent showCloseButton={false} className="w-full gap-0 sm:max-w-xl" onCloseAutoFocus={onCloseAutoFocus}>
        {task && <Body key={task.id} task={task} {...rest} />}
      </SheetContent>
    </Sheet>
  );
}

function Body({ projectId, projectName, task, assignee, isLead, busy, onStep, onEdit, onDelete, onChanged }: Omit<Props, "task" | "onClose" | "onCloseAutoFocus"> & { task: Task }) {
  const t = useTranslations("tasks");
  const tUi = useTranslations("ui");
  const locale = useLocale();
  const [sending, setSending] = useState(false);
  const steps = stepsFor(task, isLead);
  const main = steps.find((step) => step !== "putBack" && step !== "withdraw" && step !== "return");
  const canAttach = isLead && task.status !== "done";
  const canHandIn = task.mine && task.status === "in_progress";
  const waitsForEvidence = canHandIn && itemsOf(task, "evidence").length === 0;

  async function change(action: () => Promise<void>): Promise<boolean> {
    setSending(true);
    try {
      await action();
      return true;
    } catch (error) {
      const failure = !(error instanceof ApiError) ? "failed" : error.status === 413 ? "size" : error.status === 400 ? "type" : error.status === 409 || error.status === 404 ? "changed" : error.failure;
      toast.error(t(`actionError.${failure === "notFound" ? "changed" : failure}`));
      return false;
    } finally {
      setSending(false);
      onChanged();
    }
  }

  const files = (kind: TaskItem["kind"], mayChange: boolean) => {
    const items = itemsOf(task, kind);
    return (
      <>
        {items.length > 0 ? (
          <ItemList
            items={items.map((item) => ({ key: item.id, name: item.name, size: item.size, isLink: item.url !== null, href: item.url ?? fileHref(projectId, task.id, item.id) }))}
            busy={sending}
            onRemove={mayChange ? (key) => void change(() => removeItem(projectId, task.id, key)) : undefined}
          />
        ) : (
          !mayChange && <p className="text-muted-foreground">{t(`detail.none.${kind}`)}</p>
        )}
        {mayChange && <ItemPicker count={items.length} busy={sending} onAdd={(item: NewItem) => change(() => addItem(projectId, task.id, kind, item))} />}
      </>
    );
  };

  return (
    <>
      <SheetHeader className="surface-tile relative border-b p-5 pr-14">
        <TaskStatus status={task.status} surface="tile" />
        <SheetTitle translate="no" className="text-xl font-bold break-words">{task.title}</SheetTitle>
        <SheetDescription translate="no">{projectName}</SheetDescription>
        <SheetClose asChild>
          <Button variant="ghost" size="icon" title={tUi("close")} aria-label={tUi("close")} className="absolute top-3 right-3"><X className="size-5" aria-hidden /></Button>
        </SheetClose>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted-foreground">{t("detail.assignee")}</dt>
            <dd className="font-medium break-words">{assignee ? <span translate="no">{assignee}</span> : t("unassigned")}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">{t("detail.due")}</dt>
            <dd className={cn("font-medium", isOverdue(task) && statusWord.default.rejected)}>
              {formatDateTime(task.dueAt, locale)}{isOverdue(task) && ` (${t("overdue")})`}
            </dd>
          </div>
        </dl>
        {task.description && <p className="max-w-[70ch] break-words whitespace-pre-line">{task.description}</p>}
        {(canAttach || itemsOf(task, "attachment").length > 0) && <Section title={t("detail.attachments")}>{files("attachment", canAttach)}</Section>}
        {task.status !== "todo" && <Section title={t("detail.evidence")}>{files("evidence", canHandIn)}</Section>}
        {task.reviews.length > 0 && (
          <Section title={t("detail.reviews")}>
            <ul className="flex flex-col gap-3">
              {task.reviews.map((review) => (
                <li key={review.id} className={cn("flex flex-col gap-1 rounded-control border border-l-4 bg-card px-3 py-2", toneEdge[review.decision === "approved" ? "approved" : "rejected"])}>
                  <p className="text-sm text-muted-foreground">
                    {t(`detail.${review.decision}`, { name: review.reviewer ?? t("detail.formerLead"), date: formatDateTime(review.at, locale) })}
                  </p>
                  {review.comment && <p className="break-words whitespace-pre-line">{review.comment}</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>

      {(steps.length > 0 || isLead) && (
        <div className="border-t">
          {waitsForEvidence && <p className="px-4 pt-3 text-sm text-muted-foreground">{t("detail.needsEvidence")}</p>}
          <SheetFooter className="flex-row flex-wrap justify-end p-4">
            {isLead && (
              <div className="mr-auto flex gap-2">
                <Button variant="ghost" size="icon" title={t("delete")} aria-label={t("delete")} onClick={() => onDelete(task)}><Trash aria-hidden /></Button>
                {task.status !== "done" && (
                  <Button variant="ghost" size="icon" title={t("edit")} aria-label={t("edit")} onClick={() => onEdit(task)}><PencilSimple aria-hidden /></Button>
                )}
              </div>
            )}
            {steps.filter((step) => step !== main).map((step) => (
              <Button key={step} variant="outline" disabled={busy || sending} onClick={() => onStep(task, step)}>{t(`step.${step}`)}</Button>
            ))}
            {main && !(main === "submit" && waitsForEvidence) && <Button disabled={busy || sending} onClick={() => onStep(task, main)}>{t(`step.${main}`)}</Button>}
          </SheetFooter>
        </div>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}
