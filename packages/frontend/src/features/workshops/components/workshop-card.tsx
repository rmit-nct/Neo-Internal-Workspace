"use client";

import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowSquareOut, ArrowUUpLeft, CalendarDots, CheckCircle, CircleDashed, DotsThreeVertical, MapPin, PencilSimple, Trash, XCircle } from "@phosphor-icons/react";
import { formatList, formatTimes, formatWeekday } from "@/shared/lib/format";
import { statusGlyph, statusWord } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import { toVietnamInput } from "@/shared/lib/vietnam-time";
import { Button } from "@/shared/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { CalendarMenu } from "./calendar-menu";
import { hasStarted, isPast, missingItems, mustCancel, type Workshop } from "../models/workshop";

/** What a manager can do from the card. Members only register and add it to their calendar. */
export type WorkshopActions = {
  onEdit: (button: HTMLButtonElement) => void;
  onPublish: (button: HTMLButtonElement) => void;
  onTakeBack: (button: HTMLButtonElement) => void;
  onCancel: (button: HTMLButtonElement) => void;
  onDelete: (button: HTMLButtonElement) => void;
  onResend: () => void;
};

export function WorkshopCard({ workshop, now, actions }: { workshop: Workshop; now: number; actions?: WorkshopActions }) {
  const t = useTranslations("workshops");
  const { title, room, description, formUrl, status } = workshop;
  const past = isPast(workshop, now);
  return (
    <li className="glass-table flex min-w-0 flex-col gap-3 rounded-box border p-5">
      {(actions || status === "cancelled") && <Status status={status} />}
      <h3 translate="no" className="text-xl font-bold break-words">{title}</h3>
      <div className="flex flex-col gap-1.5">
        <p className="flex items-start gap-2 font-medium">
          <CalendarDots className="mt-0.5 size-5 shrink-0 text-link" aria-hidden />
          <When workshop={workshop} />
        </p>
        <p className="flex min-w-0 items-start gap-2">
          <MapPin className="mt-0.5 size-5 shrink-0 text-link" aria-hidden />
          <span className="min-w-0 break-words">{room ? t("roomValue", { room }) : t("noRoom")}</span>
        </p>
      </div>
      {description && <p className="break-words whitespace-pre-line text-muted-foreground">{description}</p>}
      {actions && <ManagerNotes workshop={workshop} now={now} onResend={actions.onResend} />}
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {status === "published" && !past && (
          <Button asChild>
            <a href={formUrl} target="_blank" rel="noreferrer" aria-label={t("registerNamed", { title })}>
              {t("register")}
              <ArrowSquareOut aria-hidden />
            </a>
          </Button>
        )}
        {status === "published" && !past && <CalendarMenu workshop={workshop} />}
        {actions && status === "draft" && missingItems(workshop, now).length === 0 && (
          <Button aria-label={t("publishNamed", { title })} onClick={(event) => actions.onPublish(event.currentTarget)}>{t("publish")}</Button>
        )}
        {actions && status !== "cancelled" && (
          <Button variant="outline" aria-label={t("editNamed", { title })} onClick={(event) => actions.onEdit(event.currentTarget)}>
            <PencilSimple aria-hidden />
            {t("edit")}
          </Button>
        )}
        {actions && status === "published" && !hasStarted(workshop, now) && <MoreMenu title={title} actions={actions} />}
        {actions && mustCancel(workshop, now) && missingItems(workshop, now).length === 0 && (
          <Button variant="ghost" aria-label={t("cancelNamed", { title })} onClick={(event) => actions.onCancel(event.currentTarget)}>
            <XCircle aria-hidden />
            {t("cancel")}
          </Button>
        )}
        {actions && status === "draft" && !mustCancel(workshop, now) && (
          <Button variant="ghost" aria-label={t("deleteNamed", { title })} onClick={(event) => actions.onDelete(event.currentTarget)}>
            <Trash aria-hidden />
            {t("delete")}
          </Button>
        )}
      </div>
    </li>
  );
}

// Non-modal, so the dialog that opens next can take the focus.
function MoreMenu({ title, actions }: { title: string; actions: WorkshopActions }) {
  const t = useTranslations("workshops");
  const button = useRef<HTMLButtonElement>(null);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button ref={button} variant="ghost" size="icon" title={t("moreNamed", { title })} aria-label={t("moreNamed", { title })}>
          <DotsThreeVertical className="size-5" weight="bold" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuItem onSelect={() => button.current && actions.onTakeBack(button.current)}>
          <ArrowUUpLeft aria-hidden />
          {t("takeBack")}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => button.current && actions.onCancel(button.current)}>
          <XCircle aria-hidden />
          {t("cancel")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const statusLooks = {
  draft: { Icon: CircleDashed, tone: "neutral" },
  published: { Icon: CheckCircle, tone: "approved" },
  cancelled: { Icon: XCircle, tone: "rejected" },
} as const;

function Status({ status }: { status: Workshop["status"] }) {
  const t = useTranslations("workshops.status");
  const { Icon, tone } = statusLooks[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap", statusWord.default[tone])}>
      <Icon aria-hidden weight="fill" className={cn("size-4.5 shrink-0", statusGlyph.default[tone])} />
      {t(status)}
    </span>
  );
}

function When({ workshop: { startsAt, endsAt } }: { workshop: Workshop }) {
  const t = useTranslations("workshops");
  const locale = useLocale();
  if (!startsAt) return <span>{t("noDate")}</span>;
  const [day, time] = toVietnamInput(startsAt).split("T");
  return (
    <time dateTime={startsAt} className="tabular">
      {formatWeekday(day, locale)}, {endsAt ? formatTimes(startsAt, endsAt) : time} <span className="font-normal text-muted-foreground">({t("timeZone")})</span>
    </time>
  );
}

function ManagerNotes({ workshop, now, onResend }: { workshop: Workshop; now: number; onResend: () => void }) {
  const t = useTranslations("workshops");
  const locale = useLocale();
  if (workshop.status === "draft") {
    const missing = missingItems(workshop, now);
    const told = mustCancel(workshop, now);
    if (missing.length === 0 && !told) return null;
    return (
      <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        {missing.length > 0 && <p>{t("missing", { items: formatList(missing.map((item) => t(`missingItem.${item}`)), locale) })}</p>}
        {told && <p>{t(missing.length > 0 ? "toldIncomplete" : "told")}</p>}
      </div>
    );
  }
  const { sent, waiting, unsent } = workshop.emails ?? { sent: 0, waiting: 0, unsent: 0 };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span role="status" className="text-muted-foreground">{waiting > 0 ? t("emails.waiting", { count: waiting }) : t("emails.sent", { count: sent })}</span>
      {unsent > 0 && <span className="font-medium text-destructive">{t("emails.unsent", { count: unsent })}</span>}
      {unsent > 0 && !hasStarted(workshop, now) && (
        <Button variant="outline" size="sm" aria-label={t("emails.retryNamed", { title: workshop.title })} onClick={onResend}>{t("emails.retry")}</Button>
      )}
    </div>
  );
}
