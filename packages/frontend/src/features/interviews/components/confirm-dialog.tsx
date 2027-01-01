"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { useReturnFocus } from "../hooks/use-return-focus";
import type { Refusal } from "../models/problems";
import { Problem } from "./problem";

export type Question = {
  title: string;
  text: React.ReactNode;
  action: string;
  /** Closes the dialog when it answers null. A problem is written in the dialog. */
  onConfirm: () => Promise<Refusal | null> | null;
};

/** Asks before something that cannot be undone, and says what will happen (docs/DESIGN.md, section 12). */
export function ConfirmDialog({ question, onClose }: { question: Question; onClose: () => void }) {
  const t = useTranslations("interviews");
  const focus = useReturnFocus();
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    const problem = await question.onConfirm();
    setBusy(false);
    if (problem) setRefusal(problem);
    else onClose();
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent {...focus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{question.title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2 text-base text-muted-foreground">{question.text}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Problem refusal={refusal} />
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            aria-busy={busy || undefined}
            onClick={(event) => {
              event.preventDefault(); // the dialog closes after the answer, not on the click
              void confirm();
            }}
          >
            {question.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
