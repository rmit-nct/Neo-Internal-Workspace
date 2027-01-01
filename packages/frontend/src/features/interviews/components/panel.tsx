"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react";
import { Button } from "@/shared/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetTitle } from "@/shared/ui/sheet";
import { useReturnFocus } from "../hooks/use-return-focus";

/**
 * The side panel for everything that is done on this page: a navy header, the content, and the buttons, which stay in
 * sight. With `onSubmit` it is one form, so Enter saves.
 */
export function Panel({
  title,
  description,
  slotId,
  onClose,
  onSubmit,
  footer,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  /** The slot whose row gets the focus when the button that opened the panel is gone. */
  slotId?: string;
  onClose: () => void;
  onSubmit?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations("ui");
  const focus = useReturnFocus(slotId);
  const heading = useRef<HTMLHeadingElement>(null);
  const Body = onSubmit ? "form" : "div";
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        {...focus}
        onOpenAutoFocus={(event) => {
          event.preventDefault(); // the title first, not the close button
          focus.onOpenAutoFocus();
          heading.current?.focus();
        }}
        showCloseButton={false}
        {...(!description && { "aria-describedby": undefined })}
        className="w-full gap-0 sm:max-w-[min(35rem,calc(100%-3rem))]"
      >
        <header className="surface-tile flex shrink-0 items-start justify-between gap-3 p-4 md:px-6 md:py-5">
          <div className="flex min-w-0 flex-col gap-1">
            <SheetTitle ref={heading} tabIndex={-1} className="text-lg outline-none">{title}</SheetTitle>
            {description && <SheetDescription className="text-base">{description}</SheetDescription>}
          </div>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label={t("close")} title={t("close")}>
              <X className="size-5" aria-hidden />
            </Button>
          </SheetClose>
        </header>
        <Body
          noValidate={onSubmit ? true : undefined}
          onSubmit={
            onSubmit &&
            ((event: React.FormEvent) => {
              event.preventDefault();
              onSubmit();
            })
          }
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4 md:p-6">{children}</div>
          {footer && <SheetFooter className="shrink-0 border-t p-4 md:px-6">{footer}</SheetFooter>}
        </Body>
      </SheetContent>
    </Sheet>
  );
}

/** A titled part of a panel. */
export function PanelSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t pt-5 first:border-0 first:pt-0">
      <h3 className="text-md font-semibold">{title}</h3>
      {children}
    </section>
  );
}
