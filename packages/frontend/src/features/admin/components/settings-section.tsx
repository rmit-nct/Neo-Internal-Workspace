"use client";

import { Fragment, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import type { SectionForm } from "../hooks/use-section-form";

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
  const heading = useRef<HTMLHeadingElement>(null);
  const { message, dirty, saving } = form;

  // Save and Discard disappear after they did their work. Keyboard focus then goes to the section's title, not to
  // the top of the page.
  const hadButtons = useRef(false);
  useEffect(() => {
    if (hadButtons.current && !dirty && document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    hadButtons.current = dirty;
  }, [dirty]);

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
        {/* Always on the page, so a screen reader hears a new message. Takes no space while it is empty. */}
        <div aria-live="polite" className={cn(!message && "-mt-5")}>
          {message && (
            <p className={cn("flex items-start gap-1.5", message.code === "saved" ? "text-status-approved-fg" : "text-destructive")}>
              {message.code === "saved" ? (
                <CheckCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
              ) : (
                <WarningCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
              )}
              <span>
                {message.code === "checkFields"
                  ? t("messages.checkFields", { count: message.count })
                  : message.code === "otherSection"
                    ? t("messages.otherSection", { section: t(`sections.${message.section}.title`) })
                    : t(`messages.${message.code}`)}
              </span>
            </p>
          )}
        </div>
        {dirty && (
          // Pressing a button here must not leave the field first: its error would appear and push the button away
          // from under the pointer, and the click would be lost.
          <div className="flex flex-wrap gap-2" onMouseDown={(event) => event.preventDefault()}>
            <Button type="submit" aria-busy={saving || undefined}>
              {t(saving ? "saving" : "save")}
            </Button>
            {!saving && (
              <Button type="button" variant="ghost" onClick={form.discard}>
                {t("discard")}
              </Button>
            )}
          </div>
        )}
      </form>
    </SectionFrame>
  );
}
