"use client";

import { useEffect, useState, type ComponentProps, type ReactNode, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/ui/sheet";

export type FormSheetControls = {
  saving: boolean;
  setSaving: (saving: boolean) => void;
  /** Call it on every edit: from then on closing asks first. */
  markChanged: () => void;
  /** Closes, or asks when there are changes. Does nothing while saving. */
  requestClose: () => void;
  /** Closes without asking, once the form is saved. */
  close: () => void;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  returnFocus: RefObject<HTMLButtonElement | null>;
  /** The form. It is mounted with the sheet, so every opening starts from the saved values. */
  children: (sheet: FormSheetControls) => ReactNode;
};

/** A side sheet that holds one form and never loses typed text without asking (docs/DESIGN.md, "Forms"). */
export function FormSheet({ open, onOpenChange, title, description, returnFocus, children }: Props) {
  const t = useTranslations("ui");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);

  // Reloading or closing the tab loses the form too.
  useEffect(() => {
    if (!open || !dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [open, dirty]);

  function close() {
    setDirty(false);
    setAsking(false);
    onOpenChange(false);
  }
  const requestClose = () => (saving ? undefined : dirty ? setAsking(true) : close());

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <SheetContent
          showCloseButton={false}
          className="w-full gap-0 sm:max-w-xl"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus.current?.focus();
          }}
        >
          <SheetHeader className="surface-tile relative border-b p-5 pr-14">
            <SheetTitle className="text-xl font-bold">{title}</SheetTitle>
            <SheetDescription>{description}</SheetDescription>
            <SheetClose asChild>
              <Button variant="ghost" size="icon" title={t("close")} aria-label={t("close")} className="absolute top-3 right-3">
                <X className="size-5" aria-hidden />
              </Button>
            </SheetClose>
          </SheetHeader>
          {children({ saving, setSaving, markChanged: () => setDirty(true), requestClose, close })}
        </SheetContent>
      </Sheet>

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("discard.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("discard.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("discard.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={close}>{t("discard.confirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export const formControl =
  "w-full min-w-0 rounded-control border border-input bg-card px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-invalid:border-destructive";

export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={cn(formControl, "h-9 pointer-coarse:min-h-11")} />;
}

export function Field({ htmlFor, label, error, className, children }: { htmlFor: string; label: string; error?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="font-medium">{label}</label>
      {children}
      {error}
    </div>
  );
}
