"use client";

import { useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field, FormSheet, formControl, type FormSheetControls } from "@/shared/components/form-sheet";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { cn } from "@/shared/lib/utils";
import { fromVietnamInput, toVietnamInput } from "@/shared/lib/vietnam-time";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SheetFooter } from "@/shared/ui/sheet";
import { hasStarted, isAnnounced, isFormLink, type Workshop } from "../models/workshop";
import { saveWorkshop } from "../services/workshops-service";

// The same limits as packages/api/workshops.mjs. The server checks again and stays the authority.
const LINE_MAX = 120;
const DESCRIPTION_MAX = 2000;
const URL_MAX = 500;

type SaveError = Exclude<ApiFailure, "notFound"> | "refused";
function toSaveError(error: unknown): SaveError {
  if (!(error instanceof ApiError) || error.failure === "notFound") return "failed";
  return error.status === 400 || error.status === 409 ? "refused" : error.failure;
}

type Props = {
  /** Left out when creating. */
  workshop?: Workshop;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
};

export function WorkshopFormSheet({ workshop, open, onOpenChange, onSaved, returnFocus }: Props) {
  const t = useTranslations("workshops.form");
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      returnFocus={returnFocus}
      title={t(workshop ? "editTitle" : "createTitle")}
      description={t(workshop?.status === "published" ? "descriptionPublished" : "description")}
    >
      {(sheet) => <WorkshopForm workshop={workshop} sheet={sheet} onSaved={onSaved} />}
    </FormSheet>
  );
}

function WorkshopForm({ workshop, sheet, onSaved }: { workshop?: Workshop; sheet: FormSheetControls; onSaved: () => void }) {
  const t = useTranslations("workshops.form");
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [input, setInput] = useState(() => {
    const [date, time] = toVietnamInput(workshop?.startsAt ?? null).split("T");
    const end = toVietnamInput(workshop?.endsAt ?? null).slice(11);
    return {
      title: workshop?.title ?? "",
      date,
      time: time ?? "",
      end,
      room: workshop?.room ?? "",
      description: workshop?.description ?? "",
      formUrl: workshop?.formUrl ?? "",
    };
  });
  const [initial] = useState(input);
  // Null until the person decides. Until then the box follows the change: a new time or room is worth an email.
  const [notifyChoice, setNotifyChoice] = useState<boolean | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);

  function change(part: Partial<typeof input>) {
    setInput((current) => ({ ...current, ...part }));
    sheet.markChanged();
  }

  // A draft may be incomplete, but a date needs its time and the other way round.
  const complete = workshop?.status === "published";
  const canNotify = complete && isAnnounced(workshop) && !hasStarted(workshop, Date.now());
  const moved = (["date", "time", "end", "room"] as const).some((key) => input[key].trim() !== initial[key]);
  const notify = canNotify && (notifyChoice ?? moved);
  const room = input.room.trim();
  const formUrl = input.formUrl.trim();
  const wrong = new Set<string>();
  if (!input.title.trim() || input.title.trim().length > LINE_MAX) wrong.add("name");
  if (!input.date && (complete || input.time || input.end)) wrong.add("date");
  if (!input.time && (complete || input.date || input.end)) wrong.add("time");
  if (input.end ? input.time && input.end <= input.time : complete) wrong.add("end");
  if ((complete && !room) || room.length > LINE_MAX) wrong.add("room");
  if (input.description.trim().length > DESCRIPTION_MAX) wrong.add("description");
  if (formUrl ? !isFormLink(formUrl) || formUrl.length > URL_MAX : complete) wrong.add("formUrl");
  // Errors show after the first submit and then follow the typing (docs/DESIGN.md, "Forms").
  const field = (name: "name" | "date" | "time" | "end" | "room" | "description" | "formUrl") => {
    const shown = submitted && wrong.has(name);
    return {
      props: { id: `${id}-${name}`, "data-field": name, "aria-invalid": shown, "aria-describedby": shown ? `${id}-${name}-error` : undefined },
      error: shown ? <p id={`${id}-${name}-error`} className="text-sm text-destructive">{t(`fieldError.${name}`)}</p> : null,
    };
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sheet.saving) return;
    setSubmitted(true);
    setSaveError(null);
    if (wrong.size > 0) {
      const first = Array.from(form.current?.querySelectorAll<HTMLElement>("[data-field]") ?? []).find((el) => wrong.has(el.dataset.field ?? ""));
      first?.focus();
      return;
    }
    sheet.setSaving(true);
    try {
      const { title, date, time, end, description } = input;
      const at = (clock: string) => (date && clock ? fromVietnamInput(`${date}T${clock}`) : null);
      await saveWorkshop({ title, room, description, formUrl, startsAt: at(time), endsAt: at(end) }, workshop?.id, notify);
      toast.success(t(notify ? "savedAndTold" : workshop ? "saved" : "created", { title: title.trim() }));
      sheet.close();
      onSaved();
    } catch (error) {
      setSaveError(toSaveError(error)); // what was typed stays
    } finally {
      sheet.setSaving(false);
    }
  }

  const title = field("name");
  const date = field("date");
  const time = field("time");
  const end = field("end");
  const roomField = field("room");
  const about = field("description");
  const link = field("formUrl");

  return (
    <form ref={form} noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        {!complete && <p className="text-muted-foreground">{t("later")}</p>}
        <Field htmlFor={title.props.id} label={t("name")} error={title.error}>
          <Input {...title.props} autoComplete="off" value={input.title} onChange={(event) => change({ title: event.target.value })} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field htmlFor={date.props.id} label={t("date")} error={date.error}>
            <Input {...date.props} type="date" max="9999-12-31" value={input.date} onChange={(event) => change({ date: event.target.value })} />
          </Field>
          <Field htmlFor={time.props.id} label={t("time")} error={time.error}>
            <Input {...time.props} type="time" value={input.time} onChange={(event) => change({ time: event.target.value })} />
          </Field>
          <Field htmlFor={end.props.id} label={t("end")} error={end.error}>
            <Input {...end.props} type="time" value={input.end} onChange={(event) => change({ end: event.target.value })} />
          </Field>
        </div>
        <Field htmlFor={roomField.props.id} label={t("room")} error={roomField.error}>
          <Input {...roomField.props} autoComplete="off" value={input.room} onChange={(event) => change({ room: event.target.value })} />
        </Field>
        <Field htmlFor={about.props.id} label={t("about")} error={about.error}>
          <textarea
            {...about.props}
            rows={5}
            className={cn(formControl, "py-2")}
            value={input.description}
            onChange={(event) => change({ description: event.target.value })}
          />
        </Field>
        <Field htmlFor={link.props.id} label={t("formUrl")} error={link.error}>
          <Input {...link.props} type="url" autoComplete="off" placeholder="https://forms.office.com/r/" value={input.formUrl} onChange={(event) => change({ formUrl: event.target.value })} />
        </Field>
        {canNotify && (
          <label className="flex cursor-pointer items-start gap-3 rounded-box border p-3">
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-link" checked={notify} onChange={(event) => setNotifyChoice(event.target.checked)} />
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{t("notify")}</span>
              <span className="text-sm text-muted-foreground">{t("notifyHint")}</span>
            </span>
          </label>
        )}
      </div>

      <div className="border-t">
        <p aria-live="polite" className="px-4 pt-3 font-medium text-destructive empty:hidden">
          {saveError ? t(`saveError.${saveError}`) : submitted && wrong.size > 0 ? t("checkFields", { count: wrong.size }) : ""}
        </p>
        <SheetFooter className="flex-row justify-end p-4">
          <Button type="button" variant="outline" onClick={sheet.requestClose}>{t("cancel")}</Button>
          <Button type="submit" aria-disabled={sheet.saving}>{t(sheet.saving ? "saving" : notify ? "saveAndSend" : workshop ? "save" : "create")}</Button>
        </SheetFooter>
      </div>
    </form>
  );
}
