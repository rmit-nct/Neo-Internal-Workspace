import { useTranslations } from "next-intl";
import { CheckCircle, HourglassMedium, MinusCircle } from "@phosphor-icons/react";
import { statusGlyph, statusWord } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import type { MemberStatus } from "../models/member";

// An account state is not a decision, so it never uses the yellow "waiting" mark.
const icons = { active: CheckCircle, pending: HourglassMedium, inactive: MinusCircle } as const;

export function AccountStatus({ status }: { status: MemberStatus }) {
  const t = useTranslations("roster.status");
  const Icon = icons[status];
  const tone = status === "active" ? "approved" : "neutral";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap", statusWord.default[tone])}>
      <Icon aria-hidden weight="fill" className={cn("size-4.5 shrink-0", statusGlyph.default[tone])} />
      {t(status)}
    </span>
  );
}
