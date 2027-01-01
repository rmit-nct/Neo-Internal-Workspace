"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import type { SectionForm } from "../hooks/use-section-form";
import { FormNote, SaveButtons, useFocusAfterSave } from "./form-footer";

/** The frame of every section on the settings page: its title and purpose on the left, its content on the right. */
export function SectionFrame({
  name,
  headingRef,
  children,
}: {
  name: SectionForm["name"] | "retention";
  headingRef?: React.Ref<HTMLHeadingElement>;
  children: React.ReactNode;
}) {
  const t = useTranslations("admin.settings.sections");
  return (
    <section
      id={name}
      aria-labelledby={`${name}-title`}
      className="grid gap-x-10 gap-y-5 rounded-box border bg-card p-4 sm:p-6 xl:grid-cols-[17rem_minmax(0,1fr)]"
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${name}-title`} ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
          {t(`${name}.title`)}
        </h2>
        <p className="max-w-[70ch] text-muted-foreground">{t(`${name}.description`)}</p>
      </div>
      <div className="min-w-0 max-w-[720px]">{children}</div>
    </section>
  );
}

/** A section with fields. Save and Discard appear once something changed, and save this section only. */
export function SettingsSection({ form, children }: { form: SectionForm; children: React.ReactNode }) {
  const t = useTranslations("admin.settings");
  const { message, dirty } = form;
  const heading = useFocusAfterSave(dirty);

  return (
    <SectionFrame name={form.name} headingRef={heading}>
      <form
        noValidate
        aria-labelledby={`${form.name}-title`}
        onSubmit={(event) => {
          event.preventDefault();
          if (dirty) void form.save();
        }}
        className="flex flex-col gap-5"
      >
        <Fragment key={form.discards}>{children}</Fragment>
        <FormNote good={message?.code === "saved"}>
          {message &&
            (message.code === "checkFields"
              ? t("messages.checkFields", { count: message.count })
              : message.code === "otherSection"
                ? t("messages.otherSection", { section: t(`sections.${message.section}.title`) })
                : t(`messages.${message.code}`))}
        </FormNote>
        <SaveButtons form={form} />
      </form>
    </SectionFrame>
  );
}
