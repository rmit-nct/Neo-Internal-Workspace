import { useTranslations } from "next-intl";
import { CheckCircle, CircleHalf, XCircle } from "@phosphor-icons/react/ssr";
import { cn } from "@/shared/lib/utils";
import { statusGlyph, statusTone, statusWord, type StatusKey, type StatusSurface } from "@/shared/lib/status";

// A progress glyph plus the written word, no pill (docs/DESIGN.md, "Status mark"). The glyph's shape carries the
// state without colour: a half-filled ring on a yellow disc (waiting), a disc with a check (approved), a disc with
// a cross (rejected). On a navy tile the colours switch to the tile family through the status helper.
export function StatusMark({
  status,
  surface = "default",
  className,
}: {
  status: StatusKey;
  surface?: StatusSurface;
  className?: string;
}) {
  const t = useTranslations("status");
  const tone = statusTone[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap", statusWord[surface][tone], className)}>
      <StatusGlyph status={status} surface={surface} />
      {t(status)}
    </span>
  );
}

export function StatusGlyph({ status, surface = "default" }: { status: StatusKey; surface?: StatusSurface }) {
  const tone = statusTone[status];
  if (status === "pending") {
    return (
      <span aria-hidden className={cn("inline-flex size-4.5 shrink-0 items-center justify-center rounded-full", statusGlyph[surface][tone])}>
        <CircleHalf weight="fill" className="size-3.5" />
      </span>
    );
  }
  const Icon = status === "approved" ? CheckCircle : XCircle;
  return <Icon aria-hidden weight="fill" className={cn("size-4.5 shrink-0", statusGlyph[surface][tone])} />;
}
