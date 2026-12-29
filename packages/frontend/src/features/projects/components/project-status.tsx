import { useTranslations } from "next-intl";
import { CheckCircle, CircleDashed, PauseCircle, PlayCircle } from "@phosphor-icons/react";
import { statusGlyph, statusWord, type StatusSurface, type StatusTone } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import type { ProjectStatusKey } from "../models/project";

// A project's stage is not a decision, so it never uses the yellow "waiting" mark.
const looks: Record<ProjectStatusKey, { Icon: typeof CheckCircle; tone: StatusTone }> = {
  planning: { Icon: CircleDashed, tone: "neutral" },
  active: { Icon: PlayCircle, tone: "info" },
  paused: { Icon: PauseCircle, tone: "neutral" },
  done: { Icon: CheckCircle, tone: "approved" },
};

export function ProjectStatus({ status, surface = "default" }: { status: ProjectStatusKey; surface?: StatusSurface }) {
  const t = useTranslations("projects.status");
  const { Icon, tone } = looks[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap", statusWord[surface][tone])}>
      <Icon aria-hidden weight="fill" className={cn("size-4.5 shrink-0", statusGlyph[surface][tone])} />
      {t(status)}
    </span>
  );
}
