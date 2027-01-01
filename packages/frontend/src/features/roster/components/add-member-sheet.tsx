"use client";

import { useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ApiError } from "@/shared/lib/api";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/shared/ui/sheet";
import { departments, type Department } from "../models/member";
import { addMember } from "../services/roster-service";

// The same rules as packages/api/roster-csv.mjs. The server checks again and stays the authority.
const EMAIL = /^s\d{7}@rmit\.edu\.vn$/;
const NAME_MAX = 160;

type Field = "name" | "email" | "department";
type SaveError = "existing" | "otherDepartment" | "signin" | "forbidden" | "rateLimited" | "failed";

function toSaveError(error: unknown): SaveError {
  if (!(error instanceof ApiError)) return "failed";
  // The form already checked every field, so a 400 is the one rule only the server knows.
  if (error.status === 400) return "otherDepartment";
  if (error.status === 409) return "existing";
  return error.failure === "notFound" ? "failed" : error.failure;
}

export function AddMemberSheet({
  open,
  onOpenChange,
  onAdded,
  ownDepartment,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: () => void;
  /** A manager adds to this department only. Null for Admin, who chooses. */
  ownDepartment: Department | null;
  returnFocus: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("roster.add");
  const tUi = useTranslations("ui");
  const tDept = useTranslations("department");
  const id = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [chosen, setChosen] = useState<Department | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const fullName = name.trim();
  const address = email.trim().toLowerCase();
  const dept = ownDepartment ?? chosen;
  const wrong: Field[] = [];
  if (!fullName || fullName.length > NAME_MAX) wrong.push("name");
  if (!EMAIL.test(address)) wrong.push("email");
  if (!dept) wrong.push("department");
  // Errors show after the first submit and then follow the typing (docs/DESIGN.md, "Forms").
  const shows = (field: Field) => submitted && wrong.includes(field);

  function changeOpen(next: boolean) {
    if (saving) return;
    if (!next) {
      setName("");
      setEmail("");
      setChosen(null);
      setSubmitted(false);
      setSaveError(null);
    }
    onOpenChange(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    setSaveError(null);
    if (wrong.length > 0 || !dept) {
      form.current?.querySelector<HTMLElement>(`[data-field="${wrong[0]}"]`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await addMember({ fullName, email: address, dept });
      toast.success(t("done", { name: fullName }));
      setName("");
      setEmail("");
      setChosen(null);
      setSubmitted(false);
      onOpenChange(false);
      onAdded();
    } catch (error) {
      setSaveError(toSaveError(error)); // what was typed stays
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetContent
        showCloseButton={false}
        className="w-full gap-0 sm:max-w-md"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <SheetHeader className="surface-tile relative border-b p-5 pr-14">
          <SheetTitle className="text-xl font-bold">{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" title={tUi("close")} aria-label={tUi("close")} className="absolute top-3 right-3">
              <X className="size-5" aria-hidden />
            </Button>
          </SheetClose>
        </SheetHeader>

        <form ref={form} noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-name`} className="font-medium">{t("name")}</label>
              <Input
                id={`${id}-name`}
                data-field="name"
                autoComplete="off"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={shows("name")}
                aria-describedby={shows("name") ? `${id}-name-error` : undefined}
              />
              {shows("name") && <p id={`${id}-name-error`} className="text-sm text-destructive">{t("fieldError.name")}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-email`} className="font-medium">{t("email")}</label>
              <Input
                id={`${id}-email`}
                data-field="email"
                type="email"
                autoComplete="off"
                placeholder="s1234567@rmit.edu.vn"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={shows("email")}
                aria-describedby={shows("email") ? `${id}-email-error` : undefined}
              />
              {shows("email") && <p id={`${id}-email-error`} className="text-sm text-destructive">{t("fieldError.email")}</p>}
            </div>

            {ownDepartment ? (
              <p>
                <span className="block font-medium">{t("department")}</span>
                <span translate="no" className="text-muted-foreground">{tDept(ownDepartment)}</span>
              </p>
            ) : (
              <fieldset className="flex flex-col gap-1.5" aria-describedby={shows("department") ? `${id}-dept-error` : undefined}>
                <legend className="mb-1.5 font-medium">{t("department")}</legend>
                <div className="flex flex-wrap gap-2">
                  {departments.map((option, index) => (
                    <label
                      key={option}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-input bg-card px-3 py-2 has-checked:border-link has-checked:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-coarse:min-h-11"
                    >
                      <input
                        type="radio"
                        name={`${id}-dept`}
                        data-field={index === 0 ? "department" : undefined}
                        checked={chosen === option}
                        onChange={() => setChosen(option)}
                        className="accent-link outline-none"
                      />
                      <span translate="no">{tDept(option)}</span>
                    </label>
                  ))}
                </div>
                {shows("department") && <p id={`${id}-dept-error`} className="text-sm text-destructive">{t("fieldError.department")}</p>}
              </fieldset>
            )}

            <p aria-live="polite" className="font-medium text-destructive">
              {saveError ? t(`saveError.${saveError}`) : submitted && wrong.length > 0 ? t("checkFields", { count: wrong.length }) : ""}
            </p>
          </div>

          <SheetFooter className="flex-row justify-end border-t p-4">
            <Button type="button" variant="outline" onClick={() => changeOpen(false)}>{t("cancel")}</Button>
            <Button type="submit" aria-disabled={saving}>{t(saving ? "saving" : "submit")}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
