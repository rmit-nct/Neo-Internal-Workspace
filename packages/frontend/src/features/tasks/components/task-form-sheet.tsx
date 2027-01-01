"use client";

import { useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field, FormSheet, Select, formControl, type FormSheetControls } from "@/shared/components/form-sheet";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { cn } from "@/shared/lib/utils";
import { fromVietnamInput, toVietnamInput } from "@/shared/lib/vietnam-time";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SheetFooter } from "@/shared/ui/sheet";
import type { NewItem, Task } from "../models/task";
import { addItem, saveTask } from "../services/tasks-service";
import { ItemList, ItemPicker } from "./task-items";

// The same limits as packages/api/tasks.mjs. The server checks again and stays the authority.
const TITLE_MAX = 120;
const DESCRIPTION_MAX = 2000;

export type Person = { id: string; fullName: string };
type SaveError = Exclude<ApiFailure, "notFound"> | "refused" | "changed";
function toSaveError(error: unknown): SaveError {
  if (!(error instanceof ApiError)) return "failed";
  if (error.status === 400) return "refused";
  return error.status === 409 || error.failure === "notFound" ? "changed" : error.failure;
}

type Props = {
  projectId: string;
  members: Person[];
  /** Left out when creating. */
  task?: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
};

export function TaskFormSheet({ task, open, onOpenChange, returnFocus, ...form }: Props) {
  const t = useTranslations("tasks.form");
  return (
    <FormSheet open={open} onOpenChange={onOpenChange} returnFocus={returnFocus} title={t(task ? "editTitle" : "createTitle")} description={t("description")}>
      {(sheet) => <TaskForm task={task} sheet={sheet} {...form} />}
    </FormSheet>
  );
}

function TaskForm({ projectId, members, task, sheet, onSaved }: Pick<Props, "projectId" | "members" | "task" | "onSaved"> & { sheet: FormSheetControls }) {
  const t = useTranslations("tasks.form");
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [input, setInput] = useState(() => {
    const [date, time] = toVietnamInput(task?.dueAt ?? null).split("T");
    return { title: task?.title ?? "", description: task?.description ?? "", assigneeId: task?.assigneeId ?? "", date, time: time ?? "20:00" };
  });
  const [files, setFiles] = useState<NewItem[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);

  function change(part: Partial<typeof input>) {
    setInput((current) => ({ ...current, ...part }));
    sheet.markChanged();
  }

  const due = input.date && input.time ? fromVietnamInput(`${input.date}T${input.time}`) : "";
  const sameDue = task !== undefined && due !== "" && new Date(due).getTime() === new Date(task.dueAt).getTime();
  const past = due !== "" && !sameDue && new Date(due).getTime() <= Date.now();
  const wrong = new Set<string>();
  if (!input.title.trim() || input.title.trim().length > TITLE_MAX) wrong.add("title");
  if (input.description.trim().length > DESCRIPTION_MAX) wrong.add("description");
  if (!members.some((member) => member.id === input.assigneeId)) wrong.add("assignee");
  if (!input.date || past) wrong.add("date");
  if (!input.time) wrong.add("time");
  // Errors show after the first submit and then follow the typing (docs/DESIGN.md, "Forms").
  const field = (name: "title" | "description" | "assignee" | "date" | "time") => {
    const shown = submitted && wrong.has(name);
    return {
      props: { id: `${id}-${name}`, "data-field": name, "aria-invalid": shown, "aria-describedby": shown ? `${id}-${name}-error` : undefined },
      error: shown ? <p id={`${id}-${name}-error`} className="text-sm text-destructive">{t(`fieldError.${name === "date" && past ? "past" : name}`)}</p> : null,
    };
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sheet.saving) return;
    setSubmitted(true);
    setSaveError(null);
    if (wrong.size > 0) {
      const first = Array.from(form.current?.querySelectorAll<HTMLElement>("[data-field]") ?? []).find((el) => wrong.has(el.dataset.field ?? ""));
      first?.focus();
      return;
    }
    sheet.setSaving(true);
    try {
      const { title, description, assigneeId } = input;
      const saved = await saveTask(projectId, { title, description, assigneeId, dueAt: due }, task?.id);
      // The task exists now. A file that fails is added again on the task itself, never by creating the task twice.
      let missing = 0;
      for (const file of files) await addItem(projectId, saved, "attachment", file).catch(() => (missing += 1));
      if (missing > 0) toast.error(t("filesMissing", { count: missing }));
      else toast.success(t(task ? "saved" : "created", { title: title.trim() }));
      sheet.close();
      onSaved();
    } catch (error) {
      setSaveError(toSaveError(error)); // what was typed stays
    } finally {
      sheet.setSaving(false);
    }
  }

  const title = field("title");
  const about = field("description");
  const assignee = field("assignee");
  const date = field("date");
  const time = field("time");

  return (
    <form ref={form} noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <Field htmlFor={title.props.id} label={t("title")} error={title.error}>
          <Input {...title.props} autoComplete="off" value={input.title} onChange={(event) => change({ title: event.target.value })} />
        </Field>
        <Field htmlFor={assignee.props.id} label={t("assignee")} error={assignee.error}>
          <Select {...assignee.props} value={input.assigneeId} onChange={(event) => change({ assigneeId: event.target.value })}>
            <option value="" disabled>{t("chooseAssignee")}</option>
            {members.map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}
          </Select>
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field htmlFor={date.props.id} label={t("date")} error={date.error}>
            <Input {...date.props} type="date" max="9999-12-31" value={input.date} onChange={(event) => change({ date: event.target.value })} />
          </Field>
          <Field htmlFor={time.props.id} label={t("time")} error={time.error}>
            <Input {...time.props} type="time" value={input.time} onChange={(event) => change({ time: event.target.value })} />
          </Field>
        </div>
        <Field htmlFor={about.props.id} label={t("about")} error={about.error}>
          <textarea {...about.props} rows={5} className={cn(formControl, "py-2")} value={input.description} onChange={(event) => change({ description: event.target.value })} />
        </Field>
        {!task && (
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">{t("attachments")}</h3>
            {files.length > 0 && (
              <ItemList
                items={files.map((file, index) =>
                  typeof file === "string" ? { key: String(index), name: file, size: null, isLink: true } : { key: String(index), name: file.name, size: file.size, isLink: false })}
                onRemove={(key) => setFiles((current) => current.filter((_, index) => String(index) !== key))}
              />
            )}
            <ItemPicker
              count={files.length}
              onAdd={(item) => {
                setFiles((current) => [...current, item]);
                sheet.markChanged();
                return true;
              }}
            />
          </section>
        )}
      </div>
      <div className="border-t">
        <p aria-live="polite" className="px-4 pt-3 font-medium text-destructive empty:hidden">
          {saveError ? t(`saveError.${saveError}`) : submitted && wrong.size > 0 ? t("checkFields", { count: wrong.size }) : ""}
        </p>
        <SheetFooter className="flex-row justify-end p-4">
          <Button type="button" variant="outline" onClick={sheet.requestClose}>{t("cancel")}</Button>
          <Button type="submit" aria-disabled={sheet.saving}>{t(sheet.saving ? "saving" : task ? "save" : "create")}</Button>
        </SheetFooter>
      </div>
    </form>
  );
}
