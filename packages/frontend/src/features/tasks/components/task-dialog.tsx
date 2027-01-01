"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { formControl } from "@/shared/components/form-sheet";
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
import type { Task } from "../models/task";

export type Question = { task: Task; ask: "approve" | "return" | "delete" };
const COMMENT_MAX = 1000;

// None of these can be undone, so each says first what happens (docs/DESIGN.md, "Destructive and sensitive actions").
export function TaskDialog({ question, onCancel, onConfirm }: {
  question: Question | null;
  onCancel: () => void;
  onConfirm: (question: Question, comment: string) => void;
}) {
  return (
    <AlertDialog open={question !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>{question && <Body key={question.task.id + question.ask} question={question} onConfirm={onConfirm} />}</AlertDialogContent>
    </AlertDialog>
  );
}

function Body({ question, onConfirm }: { question: Question; onConfirm: (question: Question, comment: string) => void }) {
  const t = useTranslations(`tasks.dialog.${question.ask}`);
  const tReturn = useTranslations("tasks.dialog.return");
  const id = useId();
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const needsComment = question.ask === "return";
  const wrong = needsComment && (!comment.trim() || comment.trim().length > COMMENT_MAX);
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle className="break-words">{t("title", { title: question.task.title })}</AlertDialogTitle>
        <AlertDialogDescription>{t("description")}</AlertDialogDescription>
      </AlertDialogHeader>
      {needsComment && (
        <div className="flex flex-col gap-1.5 text-left">
          <label htmlFor={id} className="font-medium">{tReturn("comment")}</label>
          <textarea
            id={id}
            rows={4}
            className={cn(formControl, "py-2")}
            value={comment}
            aria-invalid={submitted && wrong}
            aria-describedby={`${id}-error`}
            onChange={(event) => setComment(event.target.value)}
          />
          <p id={`${id}-error`} aria-live="polite" className="text-sm text-destructive empty:hidden">{submitted && wrong ? tReturn("commentError") : ""}</p>
        </div>
      )}
      <AlertDialogFooter>
        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
        <AlertDialogAction
          variant={question.ask === "delete" ? "destructive" : "default"}
          onClick={(event) => {
            if (wrong) {
              event.preventDefault(); // stay open
              setSubmitted(true);
              document.getElementById(id)?.focus();
            } else onConfirm(question, comment.trim());
          }}
        >
          {t("confirm")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}
