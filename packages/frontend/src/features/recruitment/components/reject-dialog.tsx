"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatList } from "@/shared/lib/format";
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
import { chosenDepartments, type ApplicantSummary, type Department } from "../models/applicant";

// `applicant` is the applicant as the round being decided sees it (see inRound). `othersHidden`: a manager does
// not see the other department's status, so the dialog must not claim to know it.
export type RejectTarget = { applicant: ApplicantSummary; department: Department; othersHidden: boolean };

// R3: the confirm dialog names the consequence (docs/DESIGN.md, "Destructive and sensitive actions"). No hold-to-confirm.
// Wording follows T4 and proposed value C-05: data is deleted after the rejection email is sent.
export function RejectDialog({
  target,
  onCancel,
  onConfirm,
  onCloseAutoFocus,
}: {
  target: RejectTarget | null;
  onCancel: () => void;
  onConfirm: (target: RejectTarget) => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const t = useTranslations("applicants.reject");
  const tDept = useTranslations("department");
  const locale = useLocale();

  const department = target ? tDept(target.department) : "";
  const stillIn = target
    ? chosenDepartments(target.applicant).filter(
        (other) => other !== target.department && target.applicant.decisions[other] && target.applicant.decisions[other].status !== "rejected",
      )
    : [];
  const unknown = target !== null && target.othersHidden && chosenDepartments(target.applicant).length > 1;

  return (
    <AlertDialog open={target !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        {target && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("title", { name: target.applicant.fullName, department })}</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="flex flex-col gap-2 text-base text-muted-foreground">
                  <p>{t("ends", { department })}</p>
                  <p className={!unknown && stillIn.length === 0 ? "font-medium text-foreground" : undefined}>
                    {unknown
                      ? t("mayContinue")
                      : stillIn.length > 0
                      ? t("continues", { departments: formatList(stillIn.map((d) => tDept(d)), locale) })
                      : t("deleted")}
                  </p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => onConfirm(target)}>
                {t("confirm", { department })}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
