"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";

/** Goes back to the text the app came with. The club's own text is gone after that, so it asks first. */
export function ResetDialog({ name, onReset }: { name: string; onReset: () => Promise<void> }) {
  const t = useTranslations("admin.emails.reset");
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    try {
      await onReset();
      toast.success(t("done", { name }));
    } catch {
      toast.error(t("failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="link" size="sm" className="px-0 has-[>svg]:px-0" aria-busy={busy || undefined}>
          <ArrowCounterClockwise aria-hidden />
          {t("button")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title", { name })}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{t("description")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={() => void reset()}>{t("button")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
