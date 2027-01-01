"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowUUpLeft, CalendarBlank, DotsThree, Paperclip, WarningCircle } from "@phosphor-icons/react";
import { formatDateTime, initials } from "@/shared/lib/format";
import { statusWord } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { isOverdue, isReturned, stepsFor, type Step, type Task } from "../models/task";

export function TaskCard({ task, assignee, isLead, busy, onOpen, onStep, onDrag }: {
  task: Task;
  assignee: string | null;
  isLead: boolean;
  busy: boolean;
  onOpen: () => void;
  onStep: (step: Step) => void;
  onDrag: (dragging: boolean) => void;
}) {
  const t = useTranslations("tasks");
  const locale = useLocale();
  const steps = stepsFor(task, isLead);
  const late = isOverdue(task);
  const DueIcon = late ? WarningCircle : CalendarBlank;
  return (
    <li
      draggable={steps.length > 0 && !busy}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", task.title); // Firefox starts no drag without data
        onDrag(true);
      }}
      onDragEnd={() => onDrag(false)}
      className={cn("relative flex flex-col gap-2 rounded-box border bg-card p-3 transition-colors duration-(--duration-fast) hover:bg-accent", steps.length > 0 && "md:cursor-grab")}
    >
      <div className="flex items-start gap-2">
        {/* The title's click area covers the whole card. */}
        <button id={`task-${task.id}`} type="button" onClick={onOpen} className="min-w-0 flex-1 text-left font-semibold break-words outline-none after:absolute after:inset-0 after:rounded-box focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring">
          <span translate="no">{task.title}</span>
        </button>
        {steps.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="relative z-1 -mt-1 -mr-1" title={t("move")} aria-label={t("moveNamed", { title: task.title })} disabled={busy}>
                <DotsThree weight="bold" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {steps.map((step) => <DropdownMenuItem key={step} onSelect={() => onStep(step)}>{t(`step.${step}`)}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {isReturned(task) && (
        <p className={cn("flex items-center gap-1.5 text-sm font-medium", statusWord.default.rejected)}><ArrowUUpLeft className="size-4 shrink-0" aria-hidden />{t("returned")}</p>
      )}
      <p className={cn("flex items-center gap-1.5 text-sm", late ? cn("font-medium", statusWord.default.rejected) : "text-muted-foreground")}>
        <DueIcon className="size-4 shrink-0" aria-hidden />
        <span className="sr-only">{t("detail.due")}</span>
        {formatDateTime(task.dueAt, locale)}{late && ` (${t("overdue")})`}
      </p>
      <div className="flex items-center gap-2 text-sm">
        {assignee ? (
          <>
            <Avatar size="sm" aria-hidden><AvatarFallback className="bg-muted font-semibold text-foreground">{initials(assignee)}</AvatarFallback></Avatar>
            <span translate="no" className="min-w-0 break-words">{assignee}</span>
          </>
        ) : <span className="text-muted-foreground">{t("unassigned")}</span>}
        {task.items.length > 0 && (
          <span className="ml-auto flex shrink-0 items-center gap-1 text-muted-foreground">
            <Paperclip className="size-4" aria-hidden />
            <span className="sr-only">{t("itemCount", { count: task.items.length })}</span>
            <span aria-hidden>{task.items.length}</span>
          </span>
        )}
      </div>
    </li>
  );
}
