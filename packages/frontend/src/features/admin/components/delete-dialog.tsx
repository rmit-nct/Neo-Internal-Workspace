"use client";

import { useTranslations } from "next-intl";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/shared/ui/alert-dialog";

/**
 * The last step before deleting (docs/DESIGN.md, "Destructive and sensitive actions"): how many people, what is
 * deleted, and that it cannot be undone. It stays open until the server has answered.
 */
export function DeleteDialog({
  count,
  open,
  deleting,
  onCancel,
  onConfirm,
  onCloseAutoFocus,
}: {
  count: number;
  open: boolean;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const t = useTranslations("admin.retention");
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !deleting && onCancel()}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("dialogTitle", { count })}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2 text-base text-muted-foreground">
              <p>{t("dialogWhat")}</p>
              <p className="font-medium text-foreground">{t("dialogFinal")}</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {!deleting && <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>}
          <AlertDialogAction
            variant="destructive"
            aria-busy={deleting || undefined}
            onClick={(event) => {
              event.preventDefault(); // the dialog closes after the answer, not on the click
              if (!deleting) onConfirm();
            }}
          >
            {deleting ? t("deleting") : t("button", { count })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
