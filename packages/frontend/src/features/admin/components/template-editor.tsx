"use client";

import { useCallback, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatDate, toVietnamDay } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { useEmailForm } from "../hooks/use-email-form";
import { checkTemplate } from "../models/email-errors";
import type { Emails, EmailTemplate, EmailText } from "../models/emails";
import { resetTemplate, saveTemplate } from "../services/email-service";
import { controlProps, emailControl, EmailField } from "./email-field";
import { EmailFormFrame } from "./email-form-frame";
import { EmailPreviewPanel } from "./email-preview-panel";
import { FormatButtons, FormattingHelp, PlaceholderButtons, type TextControl } from "./message-tools";
import { ResetDialog } from "./reset-dialog";

/** The subject and the message of one email. */
export function TemplateEditor({
  template,
  emails,
  active,
  onSaved,
  onUnsaved,
}: {
  template: EmailTemplate;
  emails: Emails;
  active: boolean;
  onSaved: (template: EmailTemplate) => void;
  onUnsaved: (name: string, unsaved: boolean) => void;
}) {
  const t = useTranslations("admin.emails");
  const locale = useLocale();
  const { key, placeholders } = template;
  const form = useEmailForm<EmailText>(key, {
    saved: { subject: template.subject, message: template.message },
    check: (text) => checkTemplate(text, template, emails.limits),
    save: async (text) => onSaved(await saveTemplate(key, text)),
  });
  const { values, change } = form;

  // Where the buttons put things: the field that had the cursor last. Before that, the end of the message.
  const subject = useRef<HTMLInputElement>(null);
  const message = useRef<HTMLTextAreaElement>(null);
  const last = useRef<TextControl | null>(null);
  const getMessage = useCallback(() => {
    const control = message.current;
    if (control && last.current === null) control.setSelectionRange(control.value.length, control.value.length);
    return control;
  }, []);

  return (
    <EmailFormFrame
      form={form}
      title={t(`names.${key}`)}
      description={t(`when.${key}`)}
      active={active}
      onUnsaved={onUnsaved}
      aside={
        <EmailPreviewPanel
          form={form}
          templateKey={key}
          draft={values}
          version={JSON.stringify(emails.signature)}
          active={active}
          updateNotice={key === "interviewConfirmation" ? emails.updateNotice : undefined}
        />
      }
    >
      <div className="-mt-3 flex flex-wrap items-center gap-x-3 text-sm">
        <span>
          {template.isDefault || !template.updatedAt
            ? t("original")
            : t("changedOn", { date: formatDate(toVietnamDay(template.updatedAt), locale) })}
        </span>
        {!template.isDefault && (
          <ResetDialog
            name={t(`names.${key}`)}
            onReset={async () => {
              onSaved(await resetTemplate(key));
              form.discard();
              // The button that was pressed is gone now.
              document.getElementById(`${key}-title`)?.focus();
            }}
          />
        )}
      </div>

      <EmailField form={form} field="subject" label={t("fields.subject")}>
        <Input
          ref={subject}
          {...controlProps(form, "subject")}
          value={values.subject}
          onChange={(event) => change({ ...values, subject: event.target.value })}
          onFocus={() => (last.current = subject.current)}
          className={cn(emailControl, "pointer-coarse:h-11")}
        />
      </EmailField>

      <EmailField form={form} field="message" label={t("fields.message")}>
        <FormatButtons getMessage={getMessage} />
        <Textarea
          ref={message}
          {...controlProps(form, "message")}
          value={values.message}
          onChange={(event) => change({ ...values, message: event.target.value })}
          onFocus={() => (last.current = message.current)}
          className={cn(emailControl, "min-h-96 leading-relaxed")}
        />
      </EmailField>
      <FormattingHelp />
      <PlaceholderButtons
        placeholders={placeholders}
        getControl={({ inSubject }) => (inSubject && last.current && last.current === subject.current ? subject.current : getMessage())}
      />
    </EmailFormFrame>
  );
}
