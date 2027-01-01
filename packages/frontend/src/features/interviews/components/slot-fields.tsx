"use client";

import { useTranslations } from "next-intl";
import { WarningCircle } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";
import { useWhen } from "../hooks/use-when";
import type { SlotErrors, SlotField, SlotValues } from "../models/slot-form";

// The fields of a slot, for adding and for editing. `id` keeps two forms apart.

export type SlotFieldsProps = {
  id: string;
  values: SlotValues;
  errors: SlotErrors;
  onChange: (changes: Partial<SlotValues>) => void;
};
type FieldProps = SlotFieldsProps & { field: Exclude<SlotField, "extra">; optional?: boolean; help?: React.ReactNode };

// 16px text on phones, or iOS zooms in when a field gets focus. 44px tall on touch screens.
export const control = "text-md md:text-base pointer-coarse:h-11";

export function SlotInput({ id, values, errors, onChange, field, optional, help, ...input }: FieldProps & Omit<React.ComponentProps<"input">, "onChange" | "id">) {
  const t = useTranslations("interviews.form");
  const inputId = `${id}-${field}`;
  const error = errors[field];
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={inputId} className="self-start font-medium">
        {t(`fields.${field}`)} {optional && <span className="font-normal text-muted-foreground">{t("optional")}</span>}
      </label>
      <Input
        id={inputId}
        name={field}
        autoComplete="off"
        value={values[field]}
        onChange={(event) => onChange({ [field]: event.target.value })}
        aria-invalid={error ? true : undefined}
        aria-describedby={[help && `${inputId}-help`, error && `${inputId}-error`].filter(Boolean).join(" ") || undefined}
        {...input}
        className={cn(control, "tabular", input.className)}
      />
      {help && <p id={`${inputId}-help`} className="text-sm text-muted-foreground">{help}</p>}
      {error && (
        <p id={`${inputId}-error`} className="flex items-start gap-1.5 text-sm text-destructive">
          <WarningCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
          <span>{t(`errors.${error}`)}</span>
        </p>
      )}
    </div>
  );
}

/** The day, with its weekday in words: a browser may write 01/02 or 02/01, the words are what a person can trust. */
export function DayField(props: SlotFieldsProps) {
  const t = useTranslations("interviews.form");
  const when = useWhen();
  const { day } = props.values;
  return <SlotInput {...props} field="day" type="date" max="2999-12-31" help={/^2\d{3}-\d{2}-\d{2}$/.test(day) ? when.day(day) : t("zone")} />;
}

export function PlaceFields({ withBackup, ...props }: SlotFieldsProps & { withBackup: boolean }) {
  const t = useTranslations("interviews.form");
  const { id, values, onChange } = props;
  return (
    <>
      <SlotInput {...props} field="room" maxLength={100} optional help={t("roomHelp")} />
      <SlotInput {...props} field="note" maxLength={1000} optional help={t("noteHelp")} />
      {withBackup && (
        <div className="flex items-start gap-3">
          <Switch id={`${id}-extra`} aria-describedby={`${id}-extra-help`} checked={values.extra} onCheckedChange={(extra) => onChange({ extra })} />
          <div className="flex flex-col gap-0.5">
            <label htmlFor={`${id}-extra`} className="font-medium">{t("fields.extra")}</label>
            <p id={`${id}-extra-help`} className="text-sm text-muted-foreground">{t("extraHelp")}</p>
          </div>
        </div>
      )}
    </>
  );
}

/** After a refused save: go to the first wrong field, in the order they are on the page. */
export function focusFirstError(id: string, errors: SlotErrors) {
  const order: SlotField[] = ["day", "from", "to", "minutes", "skipFrom", "skipTo"];
  const first = order.find((field) => errors[field]);
  if (first) document.getElementById(`${id}-${first}`)?.focus();
}
