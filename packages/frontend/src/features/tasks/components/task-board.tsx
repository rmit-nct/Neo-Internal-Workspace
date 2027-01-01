"use client";

import { useCallback, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Kanban, Plus, WarningCircle } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageMessage } from "@/shared/components/page-message";
import { useResource } from "@/shared/hooks/use-resource";
import { ApiError } from "@/shared/lib/api";
import { waitingBadge } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { itemsOf, stepTo, taskStatuses, undoOf, type Step, type Task, type TaskStatusKey } from "../models/task";
import { deleteTask, fetchBoard, takeStep } from "../services/tasks-service";
import { TaskCard } from "./task-card";
import { TaskDialog, type Question } from "./task-dialog";
import { TaskFormSheet, type Person } from "./task-form-sheet";
import { TaskSheet } from "./task-sheet";
import { TaskStatus } from "./task-status";

// Figma T03 to T10 and docs/DESIGN.md, "Board with a keyboard path". The Project Lead gives out and reviews tasks,
// each member moves their own. The server decides both again.
export function TaskBoard({ projectId, projectName, members }: { projectId: string; projectName: string; members: Person[] }) {
  const t = useTranslations("tasks");
  const { state, reload } = useResource(useCallback((signal: AbortSignal) => fetchBoard(projectId, signal), [projectId]));
  const pathname = usePathname();
  const openId = useSearchParams().get("task");
  const [form, setForm] = useState<{ open: boolean; task?: Task }>({ open: false });
  const [question, setQuestion] = useState<Question | null>(null);
  const [busy, setBusy] = useState(false);
  const [column, setColumn] = useState<TaskStatusKey>("todo"); // phones show one column at a time
  const [dragged, setDragged] = useState<Task | null>(null);
  const [over, setOver] = useState<TaskStatusKey | null>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const lastOpen = useRef<string | null>(null); // its card gets the focus back

  const isLead = state.status === "ready" && state.data.isLead;
  const tasks = state.status === "ready" ? state.data.items : [];
  const shown = tasks.find((task) => task.id === openId) ?? null;
  const nameOf = (id: string | null) => members.find((member) => member.id === id)?.fullName ?? null;
  // The open task is in the address, so it can be shared and survives a reload.
  function show(id: string | null) {
    lastOpen.current = id ?? openId;
    window.history.replaceState(null, "", id ? `${pathname}?task=${id}` : pathname);
  }

  async function run(action: () => Promise<void>, onDone: () => void) {
    setBusy(true);
    try {
      await action();
      onDone();
    } catch (error) {
      const failure = !(error instanceof ApiError) ? "failed" : error.status === 409 || error.status === 400 ? "changed" : error.failure;
      toast.error(t(`actionError.${failure === "notFound" ? "changed" : failure}`));
    }
    setBusy(false);
    reload();
  }
  function take(task: Task, step: Step, comment?: string) {
    const undo = undoOf[step];
    void run(() => takeStep(projectId, task.id, step, comment), () =>
      toast.success(t(`stepDone.${step}`, { title: task.title }), undo && { action: { label: t("undo"), onClick: () => void run(() => takeStep(projectId, task.id, undo), () => {}) } }));
  }
  function onStep(task: Task, step: Step) {
    if (step === "approve" || step === "return") setQuestion({ task, ask: step });
    else if (step === "submit" && itemsOf(task, "evidence").length === 0) show(task.id); // the sheet asks for it
    else take(task, step);
  }
  function confirm({ task, ask }: Question, comment: string) {
    setQuestion(null);
    if (ask !== "delete") return take(task, ask, comment);
    void run(() => deleteTask(projectId, task.id), () => {
      show(null);
      toast.success(t("deleted", { title: task.title }));
    });
  }

  return (
    <section aria-labelledby="task-board" className="glass-table mt-4 flex flex-col gap-4 rounded-box border p-4 sm:p-5 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="task-board" className="text-xl font-bold">{t("title")}</h2>
        {isLead && <Button ref={createButton} onClick={() => setForm({ open: true })}><Plus aria-hidden />{t("create")}</Button>}
      </div>

      {state.status === "loading" && (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t("loading")}</span>
          <div aria-hidden className="grid gap-4 md:grid-cols-4">{taskStatuses.map((status) => <Skeleton key={status} className="h-40 rounded-box" />)}</div>
        </div>
      )}
      {state.status === "error" && (
        <PageMessage role="alert" Icon={WarningCircle} title={t("error.title")} hint={t(state.failure === "signin" ? "actionError.signin" : state.failure === "rateLimited" ? "actionError.rateLimited" : "error.hint")}>
          <Button variant="outline" onClick={reload}>{t("retry")}</Button>
        </PageMessage>
      )}
      {state.status === "ready" && tasks.length === 0 && <PageMessage Icon={Kanban} title={t("empty.title")} hint={t(isLead ? "empty.lead" : "empty.member")} />}
      {tasks.length > 0 && (
        <>
          <div role="group" aria-label={t("columns")} className="grid grid-cols-2 gap-2 md:hidden">
            {taskStatuses.map((status) => (
              <Button key={status} variant={column === status ? "secondary" : "ghost"} aria-pressed={column === status} className={cn("justify-between border", column === status && "border-link")} onClick={() => setColumn(status)}>
                <TaskStatus status={status} />
                <Count status={status} tasks={tasks} />
              </Button>
            ))}
          </div>
          <div className="overflow-x-auto md:-mx-2 md:px-2">
            <div className="grid gap-4 md:grid-cols-[repeat(4,minmax(14rem,1fr))]">
              {taskStatuses.map((status) => {
                const accepts = dragged !== null && stepTo(dragged, isLead, status) !== undefined;
                return (
                  <section
                    key={status}
                    aria-label={t(`status.${status}`)}
                    className={cn("flex-col gap-3 rounded-box md:flex md:bg-muted/60 md:p-3", column === status ? "flex" : "hidden", accepts && "outline-2 outline-dashed outline-link", accepts && over === status && "md:bg-accent")}
                    onDragOver={(event) => {
                      if (!accepts) return;
                      event.preventDefault(); // allows the drop
                      setOver(status);
                    }}
                    onDragLeave={() => setOver((current) => (current === status ? null : current))}
                    onDrop={(event) => {
                      event.preventDefault();
                      const step = dragged && stepTo(dragged, isLead, status);
                      if (dragged && step) onStep(dragged, step);
                      setDragged(null);
                      setOver(null);
                    }}
                  >
                    <div className="hidden items-center justify-between md:flex">
                      <TaskStatus status={status} />
                      <Count status={status} tasks={tasks} />
                    </div>
                    <ul className="flex flex-col gap-3">
                      {tasks.filter((task) => task.status === status).map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          assignee={nameOf(task.assigneeId)}
                          isLead={isLead}
                          busy={busy}
                          onOpen={() => show(task.id)}
                          onStep={(step) => onStep(task, step)}
                          onDrag={(dragging) => {
                            setDragged(dragging ? task : null);
                            setOver(null);
                          }}
                        />
                      ))}
                    </ul>
                    {!tasks.some((task) => task.status === status) && <p className="py-4 text-center text-sm text-muted-foreground">{t("emptyColumn")}</p>}
                  </section>
                );
              })}
            </div>
          </div>
        </>
      )}

      <TaskSheet
        projectId={projectId}
        projectName={projectName}
        task={form.open ? null : shown}
        assignee={shown && nameOf(shown.assigneeId)}
        isLead={isLead}
        busy={busy}
        onClose={() => show(null)}
        onStep={onStep}
        onEdit={(task) => setForm({ open: true, task })}
        onDelete={(task) => setQuestion({ task, ask: "delete" })}
        onChanged={reload}
        onCloseAutoFocus={(event) => {
          event.preventDefault(); // the card is not a trigger, so find it by its id
          if (!form.open) document.getElementById(`task-${lastOpen.current}`)?.focus();
        }}
      />
      {isLead && (
        <TaskFormSheet projectId={projectId} members={members} task={form.task} open={form.open} onOpenChange={(open) => setForm((current) => ({ ...current, open }))} onSaved={reload} returnFocus={createButton} />
      )}
      <TaskDialog question={question} onCancel={() => setQuestion(null)} onConfirm={confirm} />
    </section>
  );
}

function Count({ status, tasks }: { status: TaskStatusKey; tasks: Task[] }) {
  const count = tasks.filter((task) => task.status === status).length;
  return <span className={cn("rounded-full px-2 text-sm tabular-nums", status === "waiting" && count > 0 ? waitingBadge : "text-muted-foreground")}>{count}</span>;
}
