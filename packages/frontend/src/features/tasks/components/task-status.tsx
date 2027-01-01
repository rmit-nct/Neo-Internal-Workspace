import { useTranslations } from "next-intl";
import { CheckCircle, CircleDashed, PlayCircle } from "@phosphor-icons/react";
import { StatusGlyph } from "@/shared/components/status-mark";
import { statusGlyph, statusWord, type StatusSurface, type StatusTone } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import type { TaskStatusKey } from "../models/task";

// docs/THEME.md, "Status colour system": only a task that waits for the lead's decision is yellow.
const looks: Record<TaskStatusKey, { Icon?: typeof CheckCircle; tone: StatusTone }> = {
  todo: { Icon: CircleDashed, tone: "neutral" },
  in_progress: { Icon: PlayCircle, tone: "info" },
  waiting: { tone: "pending" },
  done: { Icon: CheckCircle, tone: "approved" },
};

export function TaskStatus({ status, surface = "default", className }: { status: TaskStatusKey; surface?: StatusSurface; className?: string }) {
  const t = useTranslations("tasks.status");
  const { Icon, tone } = looks[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap", statusWord[surface][tone], className)}>
      {Icon ? <Icon aria-hidden weight="fill" className={cn("size-4.5 shrink-0", statusGlyph[surface][tone])} /> : <StatusGlyph status="pending" surface={surface} />}
      {t(status)}
    </span>
  );
}
