"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";

const LIMIT = 4000; // the server's limit

// Interview notes for one department. Only that department's manager and Admin can read them (the server
// sends nothing else), which the hint says out loud.
export function InterviewNote({
  departmentName,
  initial,
  onSave,
}: {
  departmentName: string;
  initial: string;
  onSave: (note: string) => Promise<boolean>;
}) {
  const t = useTranslations("applicants.note");
  const id = useId();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const ok = await onSave(value);
    setBusy(false);
    if (ok) {
      setSaved(value.trim());
      toast.success(t("saved"));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {t("label")}
      </label>
      <textarea
        id={id}
        value={value}
        maxLength={LIMIT}
        rows={4}
        onChange={(event) => setValue(event.target.value)}
        className="min-h-24 w-full resize-y rounded-control border bg-background p-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{t("hint", { department: departmentName })}</p>
        <Button variant="outline" size="sm" onClick={save} disabled={busy || value.trim() === saved}>
          {t("save")}
        </Button>
      </div>
    </div>
  );
}
