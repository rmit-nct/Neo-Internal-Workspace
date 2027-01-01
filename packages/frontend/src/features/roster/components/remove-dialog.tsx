"use client";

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
import type { Member } from "../models/member";

// Names the consequence before anything happens (docs/DESIGN.md, "Destructive and sensitive actions").
export function RemoveDialog({
  member,
  onCancel,
  onConfirm,
  onCloseAutoFocus,
}: {
  member: Member | null;
  onCancel: () => void;
  onConfirm: (member: Member) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const t = useTranslations("roster.remove");
  return (
    <AlertDialog open={member !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        {member && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("title", { name: member.fullName })}</AlertDialogTitle>
              {/* The email tells two people with the same name apart. */}
              <p translate="no" className="font-medium break-all">{member.email}</p>
              <AlertDialogDescription>{t("description")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => onConfirm(member)}>{t("confirm")}</AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
