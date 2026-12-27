"use client";

import { useTranslations } from "next-intl";
import { WarningCircle } from "@phosphor-icons/react";
import { formatList } from "@/shared/lib/format";
import { useLocale } from "next-intl";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/input";
import { emailFieldId, type EmailForm } from "../hooks/use-email-form";
import type { EmailError } from "../models/email-errors";

// 16px text on phones, or iOS zooms in when a field gets focus. 44px tall on touch screens.
export const emailControl = "text-md md:text-base";

/** What a control needs so that its label, help and error belong to it. */
export function controlProps(form: Pick<EmailForm<unknown>, "name" | "errors" | "leave">, field: string, hasHelp = false) {
  const id = emailFieldId(form.name, field);
  const error = form.errors[field];
  return {
    id,
    name: field,
    autoComplete: "off",
    "aria-describedby": [hasHelp && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
    "aria-invalid": error ? (true as const) : undefined,
    onBlur: () => form.leave(field),
  };
}

type FieldProps = { form: Pick<EmailForm<unknown>, "name" | "errors" | "leave">; field: string; label: string; help?: string };

/** Label above, help and error below (docs/DESIGN.md, "Form field"). */
export function EmailField({ form, field, label, help, children }: FieldProps & { children: React.ReactNode }) {
  const id = emailFieldId(form.name, field);
  const error = form.errors[field];
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="self-start font-medium">
        {label}
      </label>
      {children}
      {help && (
        <p id={`${id}-help`} className="max-w-[70ch] text-sm text-muted-foreground">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex max-w-[70ch] items-start gap-1.5 text-sm text-destructive">
          <WarningCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
          <span className="min-w-0 wrap-anywhere">
            <ErrorText error={error} />
          </span>
        </p>
      )}
    </div>
  );
}

export function EmailTextField({
  value,
  onChange,
  type = "text",
  ...field
}: FieldProps & { value: string; onChange: (value: string) => void; type?: "text" | "url" | "email" | "tel" }) {
  return (
    <EmailField {...field}>
      <Input
        {...controlProps(field.form, field.field, !!field.help)}
        type={type}
        spellCheck={type === "text" ? undefined : false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(emailControl, "pointer-coarse:h-11")}
      />
    </EmailField>
  );
}

function ErrorText({ error }: { error: EmailError }) {
  const t = useTranslations("admin.emails");
  const locale = useLocale();
  const nameOf = (name: string) => `“${t(`placeholders.${name}`)}”`;
  switch (error.code) {
    case "tooLong":
      return t("errors.tooLong", { max: error.max });
    case "unknownPlaceholder":
      return t("errors.unknownPlaceholder", { names: formatList(error.names.map((name) => `{${name}}`), locale) });
    case "missingPlaceholder":
      return t("errors.missingPlaceholder", {
        names: formatList(error.groups.map((names) => names.map(nameOf).join(` ${t("or")} `)), locale),
      });
    case "badLink":
      return t("errors.badLink", { address: error.address });
    default:
      return t(`errors.${error.code}`);
  }
}
