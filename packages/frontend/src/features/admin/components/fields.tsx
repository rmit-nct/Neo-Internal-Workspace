"use client";

import { useLocale, useTranslations } from "next-intl";
import { LockSimple, WarningCircle } from "@phosphor-icons/react";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { fromVietnamInput } from "@/shared/lib/vietnam-time";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import { fieldId, type SectionForm } from "../hooks/use-section-form";
import { INCOMPLETE, joinMoment, splitMoment, type FieldError } from "../models/settings-form";

// The fields of the settings page. Each one takes the section's form and the name of its field, and finds its own
// label, value and error. Label above, help and error below (docs/DESIGN.md, "Form field").

type FieldProps = { form: SectionForm; field: string; help?: string };

// 16px text on phones, or iOS zooms in when a field gets focus. 44px tall on touch screens.
const control = "text-md md:text-base pointer-coarse:h-11";

/** Browsers report a half-typed date as empty, and without a change event. This tells the two apart, on key up. */
const typed = (input: HTMLInputElement) => (input.validity.badInput ? INCOMPLETE : input.value);
const shown = (value: string) => (value === INCOMPLETE ? "" : value);

/** The ids that connect a control to its help and error text for screen readers. */
function describe({ form, field, help }: FieldProps, isDate = false) {
  const id = fieldId(form.name, field);
  const error = form.errors[field];
  const ids = [isDate && `${id}-written`, help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ");
  return { id, name: field, autoComplete: "off", "aria-describedby": ids || undefined, "aria-invalid": error ? true : undefined };
}

/**
 * The chosen date in words, next to the field. A browser writes 5 January as 01/05/2027 or 05/01/2027, depending
 * on its own language, so the words are what a person can trust. Nothing is written for a half-typed date.
 */
function WrittenDate({ id, date, time }: { id: string; date: string; time?: string }) {
  const t = useTranslations("admin.settings");
  const locale = useLocale();
  const isMoment = time !== undefined;
  const complete = /^2\d{3}-\d{2}-\d{2}$/.test(date) && (!isMoment || /^\d{2}:\d{2}$/.test(time));
  const words = complete && (isMoment ? formatDateTime(fromVietnamInput(joinMoment(date, time)), locale) : formatDate(date, locale));
  return (
    <span id={`${id}-written`} className="tabular text-sm text-muted-foreground">
      {[words, isMoment && t("zone")].filter(Boolean).join(", ")}
    </span>
  );
}

function Field({ form, field, help, children }: FieldProps & { children: React.ReactNode }) {
  const t = useTranslations("admin.settings");
  const id = fieldId(form.name, field);
  const error = form.errors[field];
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="self-start font-medium">
        {t(`fields.${field}`)}
      </label>
      {children}
      {help && (
        <p id={`${id}-help`} className="max-w-[70ch] text-sm text-muted-foreground">
          {help}
        </p>
      )}
      {error && <ErrorText id={`${id}-error`} error={error} />}
    </div>
  );
}

function ErrorText({ id, error }: { id: string; error: FieldError }) {
  const t = useTranslations("admin.settings");
  const locale = useLocale();
  const date = !error.date ? "" : error.date.includes("T") ? formatDateTime(error.date, locale) : formatDate(error.date, locale);
  return (
    <p id={id} className="flex max-w-[70ch] items-start gap-1.5 text-sm text-destructive">
      <WarningCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
      <span>{t(`errors.${error.code}`, { date, other: error.other ? t(`fields.${error.other}`) : "", max: error.max ?? 0 })}</span>
    </p>
  );
}

export function DayField(props: FieldProps) {
  const { form, field } = props;
  const { id, ...aria } = describe(props, true);
  return (
    <Field {...props}>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={id}
          {...aria}
          type="date"
          max="2999-12-31"
          value={shown(form.values[field])}
          onChange={(event) => form.change(field, typed(event.target))}
          onKeyUp={(event) => {
            const value = typed(event.currentTarget);
            if (value !== form.values[field]) form.change(field, value);
          }}
          onBlur={() => form.leave(field)}
          className={cn(control, "sm:w-60")}
        />
        <WrittenDate id={id} date={form.values[field]} />
      </div>
    </Field>
  );
}

/** A date and a time, always in Vietnam time whatever the computer's own zone (shared/lib/vietnam-time.ts). */
export function MomentField(props: FieldProps) {
  const t = useTranslations("admin.settings");
  const { form, field } = props;
  const [date, time] = splitMoment(form.values[field]);
  const { id, ...aria } = describe(props, true);
  return (
    <Field {...props}>
      <div
        className="grid grid-cols-[minmax(0,1fr)_minmax(0,9.25rem)] items-center gap-2 sm:grid-cols-[15rem_8rem_minmax(0,1fr)]"
        // The field is left only when focus leaves both inputs, so no error shows between the date and the time.
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) form.leave(field);
        }}
      >
        <Input
          id={id}
          {...aria}
          type="date"
          max="2999-12-31"
          value={shown(date)}
          onChange={(event) => form.change(field, joinMoment(typed(event.target), time))}
          onKeyUp={(event) => {
            const value = typed(event.currentTarget);
            if (value !== date) form.change(field, joinMoment(value, time));
          }}
          className={control}
        />
        <Input
          id={`${id}-time`}
          {...aria}
          name={`${field}-time`}
          aria-label={t("timeOf", { field: t(`fields.${field}`) })}
          type="time"
          value={shown(time)}
          onChange={(event) => form.change(field, joinMoment(date, typed(event.target)))}
          onKeyUp={(event) => {
            const value = typed(event.currentTarget);
            if (value !== time) form.change(field, joinMoment(date, value));
          }}
          className={control}
        />
        <div className="col-span-2 sm:col-span-1">
          <WrittenDate id={id} date={date} time={time} />
        </div>
      </div>
    </Field>
  );
}

export function TextField({ type = "text", ...props }: FieldProps & { type?: "text" | "url" }) {
  const { form, field } = props;
  return (
    <Field {...props}>
      <Input
        {...describe(props)}
        type={type}
        spellCheck={type === "url" ? false : undefined}
        value={form.values[field]}
        onChange={(event) => form.change(field, event.target.value)}
        onBlur={() => form.leave(field)}
        className={control}
      />
    </Field>
  );
}

export function LongTextField(props: FieldProps) {
  const { form, field } = props;
  return (
    <Field {...props}>
      <Textarea
        {...describe(props)}
        value={form.values[field]}
        onChange={(event) => form.change(field, event.target.value)}
        onBlur={() => form.leave(field)}
        className="text-md md:text-base"
      />
    </Field>
  );
}

/** A yes or no, written out next to the switch so the colour is never the only sign. */
export function SwitchField(props: FieldProps) {
  const t = useTranslations("admin.settings");
  const { form, field } = props;
  const { id, "aria-describedby": described } = describe(props);
  const on = form.values[field] === "true";
  return (
    <Field {...props}>
      <div className="flex items-center gap-3 pointer-coarse:min-h-11">
        <Switch id={id} aria-describedby={described} checked={on} onCheckedChange={(checked) => form.change(field, String(checked))} />
        <span aria-hidden>{t(on ? "switchOn" : "switchOff")}</span>
      </div>
    </Field>
  );
}

/** A result date after its emails started going out: plain text with the reason, not a disabled field. */
export function LockedMoment({ form, field }: FieldProps) {
  const t = useTranslations("admin.settings");
  const locale = useLocale();
  const error = form.errors[field];
  return (
    <div className="flex flex-col gap-1.5">
      <p className="font-medium">{t(`fields.${field}`)}</p>
      <p className="tabular flex items-center gap-2 text-md">
        <LockSimple className="size-4 shrink-0 text-muted-foreground" weight="fill" aria-hidden />
        {form.saved[field] ? `${formatDateTime(fromVietnamInput(form.saved[field]), locale)} (${t("zone")})` : t("notSet")}
      </p>
      <p className="max-w-[70ch] text-sm text-muted-foreground">{t("lockedReason")}</p>
      {error && <ErrorText id={`${fieldId(form.name, field)}-error`} error={error} />}
    </div>
  );
}
