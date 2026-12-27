"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

// The end of every form on the Admin pages: one message, and Save and Discard once something changed.

/** What happened to a save. Always on the page, so a screen reader hears a new message. */
export function FormNote({ good, children }: { good: boolean; children: React.ReactNode }) {
  const Icon = good ? CheckCircle : WarningCircle;
  return (
    // Takes no space while it is empty: the minus is the gap of the form around it.
    <div aria-live="polite" className={cn(!children && "-mt-5")}>
      {children && (
        <p className={cn("flex items-start gap-1.5", good ? "text-status-approved-fg" : "text-destructive")}>
          <Icon className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
          <span>{children}</span>
        </p>
      )}
    </div>
  );
}

export function SaveButtons({ form }: { form: { dirty: boolean; saving: boolean; discard: () => void } }) {
  const t = useTranslations("admin.settings");
  if (!form.dirty) return null;
  return (
    // Pressing a button here must not leave the field first: its error would appear and push the button away from
    // under the pointer, and the click would be lost.
    <div className="flex flex-wrap gap-2" onMouseDown={(event) => event.preventDefault()}>
      <Button type="submit" aria-busy={form.saving || undefined}>
        {t(form.saving ? "saving" : "save")}
      </Button>
      {!form.saving && (
        <Button type="button" variant="ghost" onClick={form.discard}>
          {t("discard")}
        </Button>
      )}
    </div>
  );
}

/**
 * Save and Discard disappear after they did their work. Keyboard focus then goes to the title that gets this ref, not
 * to the top of the page.
 */
export function useFocusAfterSave(dirty: boolean) {
  const heading = useRef<HTMLHeadingElement>(null);
  const hadButtons = useRef(false);
  useEffect(() => {
    if (hadButtons.current && !dirty && document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    hadButtons.current = dirty;
  }, [dirty]);
  return heading;
}
