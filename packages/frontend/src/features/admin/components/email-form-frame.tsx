"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import type { EmailForm } from "../hooks/use-email-form";
import { FormNote, SaveButtons, useFocusAfterSave } from "./form-footer";

/** One email, or the signature: its form on the left and the preview beside it, or below it on smaller screens. */
export function EmailFormFrame<T>({
  form,
  title,
  description,
  aside,
  active,
  onUnsaved,
  children,
}: {
  form: EmailForm<T>;
  title: string;
  description: string;
  aside: React.ReactNode;
  /** Every form stays on the page, so that changing to another email never loses what was typed. */
  active: boolean;
  onUnsaved: (name: string, unsaved: boolean) => void;
  children: React.ReactNode;
}) {
  const t = useTranslations("admin.emails");
  const { name, dirty, message } = form;
  const heading = useFocusAfterSave(dirty);
  useEffect(() => onUnsaved(name, dirty), [name, dirty, onUnsaved]);

  return (
    <div hidden={!active} className="grid min-w-0 items-start gap-2 xl:grid-cols-2">
      <form
        noValidate
        aria-labelledby={`${name}-title`}
        onSubmit={(event) => {
          event.preventDefault();
          if (dirty) void form.submit();
        }}
        className="flex min-w-0 flex-col gap-5 rounded-box border bg-card p-4 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <h2 id={`${name}-title`} ref={heading} tabIndex={-1} className="text-lg font-semibold">
            {title}
          </h2>
          <p className="max-w-[70ch] text-muted-foreground">{description}</p>
          <a href={`#${name}-preview-panel`} className="self-start py-1 text-link underline underline-offset-4 pointer-coarse:py-3 xl:hidden">
            {t("preview.jump")}
          </a>
        </div>
        {children}
        <FormNote good={message?.code === "saved"}>
          {message && (message.code === "checkFields" ? t("messages.checkFields", { count: message.count }) : t(`messages.${message.code}`))}
        </FormNote>
        <SaveButtons form={form} />
      </form>
      {aside}
    </div>
  );
}
