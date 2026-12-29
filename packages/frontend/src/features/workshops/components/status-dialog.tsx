"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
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

export type StatusChange = {
  id: string;
  title: string;
  to: "draft" | "published" | "cancelled" | "deleted";
  /** Members already had an email about it, from an earlier publish. */
  announced: boolean;
};

const dialogs = { published: "publishDialog", draft: "takeBackDialog", cancelled: "cancelDialog", deleted: "deleteDialog" } as const;

// Publishing writes to the whole club and cancelling and deleting cannot be undone, so each says so before anything happens (docs/DESIGN.md, "Destructive and sensitive actions").
export function StatusDialog({ change, onCancel, onConfirm, onCloseAutoFocus }: {
  change: StatusChange | null;
  onCancel: () => void;
  onConfirm: (change: StatusChange, notify: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const t = useTranslations("workshops");
  const [silent, setSilent] = useState(false);
  const again = change?.to === "published" && change.announced;
  const key = dialogs[change?.to ?? "draft"];
  return (
    <AlertDialog
      open={change !== null}
      onOpenChange={(open) => {
        if (open) return;
        setSilent(false); // the next question starts with the box ticked again
        onCancel();
      }}
    >
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        {change && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle className="break-words">{t(`${key}.title`, { title: change.title })}</AlertDialogTitle>
              <AlertDialogDescription>{t(again ? "publishDialog.againDescription" : `${key}.description`)}</AlertDialogDescription>
            </AlertDialogHeader>
            {again && (
              <label className="flex cursor-pointer items-start gap-3 text-left">
                <input type="checkbox" className="mt-1 size-4 shrink-0 accent-link" checked={!silent} onChange={(event) => setSilent(!event.target.checked)} />
                {t("publishDialog.notify")}
              </label>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>{t(`${key}.cancel`)}</AlertDialogCancel>
              <AlertDialogAction variant={change.to === "deleted" || change.to === "cancelled" ? "destructive" : "default"} onClick={() => onConfirm(change, again && !silent)}>{t(`${key}.confirm`)}</AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
