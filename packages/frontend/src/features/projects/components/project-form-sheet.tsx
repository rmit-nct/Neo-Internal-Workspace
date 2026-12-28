"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { fetchMembers, type Member } from "@/features/roster";
import { ApiError } from "@/shared/lib/api";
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
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/shared/ui/sheet";
import { linkKinds, projectStatuses, type Project, type ProjectInput, type ProjectLink } from "../models/project";
import { saveProject } from "../services/projects-service";

// The same limits as packages/api/projects.mjs. The server checks again and stays the authority.
const NAME_MAX = 120;
const DESCRIPTION_MAX = 1000;
const LABEL_MAX = 80;
const LINKS_MAX = 12;
const MEMBERS_MAX = 50;
const REPO = /^(https?:\/\/(www\.)?github\.com\/)?[a-z\d][a-z\d-]{0,38}\/[\w.-]{1,100}\/?$/i;

type SaveError = "roster" | "refused" | "signin" | "forbidden" | "rateLimited" | "failed";
function toSaveError(error: unknown): SaveError {
  if (!(error instanceof ApiError)) return "failed";
  if (error.status === 400) return "refused";
  if (error.status === 409) return "roster";
  return error.failure === "notFound" ? "failed" : error.failure;
}

const isWebAddress = (text: string) => URL.canParse(text) && /^https?:$/.test(new URL(text).protocol);

function toInput(project?: Project): ProjectInput {
  if (!project) return { name: "", description: "", status: "planning", repo: "", links: [], leadId: "", memberIds: [] };
  const { name, description, status, repo, links, leadId, members } = project;
  return { name, description, status, repo: repo ?? "", links, leadId, memberIds: members.map((member) => member.id) };
}

type Props = {
  /** Left out when creating. */
  project?: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (id: string) => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
};

export function ProjectFormSheet({ project, open, onOpenChange, onSaved, returnFocus }: Props) {
  const t = useTranslations("projects.form");
  const tUi = useTranslations("ui");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);

  // Reloading or closing the tab loses the form too.
  useEffect(() => {
    if (!open || !dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [open, dirty]);

  function close() {
    setDirty(false);
    setAsking(false);
    onOpenChange(false);
  }
  const requestClose = () => (saving ? undefined : dirty ? setAsking(true) : close());

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <SheetContent
          showCloseButton={false}
          className="w-full gap-0 sm:max-w-xl"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus.current?.focus();
          }}
        >
          <SheetHeader className="surface-tile relative border-b p-5 pr-14">
            <SheetTitle className="text-xl font-bold">{t(project ? "editTitle" : "createTitle")}</SheetTitle>
            <SheetDescription>{t("description")}</SheetDescription>
            <SheetClose asChild>
              <Button variant="ghost" size="icon" title={tUi("close")} aria-label={tUi("close")} className="absolute top-3 right-3">
                <X className="size-5" aria-hidden />
              </Button>
            </SheetClose>
          </SheetHeader>
          {/* Mounted with the sheet, so every opening starts from the saved project. */}
          <ProjectForm
            project={project}
            saving={saving}
            setSaving={setSaving}
            onChange={() => setDirty(true)}
            onCancel={requestClose}
            onSaved={(id) => {
              close();
              onSaved(id);
            }}
          />
        </SheetContent>
      </Sheet>

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("discard.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("discard.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("discard.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={close}>{t("discard.confirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function ProjectForm({ project, saving, setSaving, onChange, onCancel, onSaved }: {
  project?: Project;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onChange: () => void;
  onCancel: () => void;
  onSaved: (id: string) => void;
}) {
  const t = useTranslations("projects.form");
  const tStatus = useTranslations("projects.status");
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [input, setInput] = useState(() => toInput(project));
  const [roster, setRoster] = useState<Member[] | "loading" | "failed">("loading");
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);

  // A Tech Manager's roster holds Tech members only.
  function loadRoster(signal?: AbortSignal) {
    setRoster("loading");
    fetchMembers(signal).then(setRoster, () => signal?.aborted || setRoster("failed"));
  }
  useEffect(() => {
    const controller = new AbortController();
    loadRoster(controller.signal);
    return () => controller.abort();
  }, []);

  function change(part: Partial<ProjectInput>) {
    setInput((current) => ({ ...current, ...part }));
    onChange();
  }
  const changeLink = (index: number, part: Partial<ProjectLink>) =>
    change({ links: input.links.map((link, i) => (i === index ? { ...link, ...part } : link)) });

  // Someone whose account is off cannot join, but stays listed in a project they are already in.
  const people = Array.isArray(roster) ? roster.filter((person) => person.status !== "inactive" || input.memberIds.includes(person.id)) : [];
  const others = people.filter((person) => person.id !== input.leadId);

  const wrong = new Set<string>();
  if (!input.name.trim() || input.name.trim().length > NAME_MAX) wrong.add("name");
  if (input.description.trim().length > DESCRIPTION_MAX) wrong.add("description");
  if (!input.leadId) wrong.add("lead");
  if (input.memberIds.length > MEMBERS_MAX) wrong.add("members");
  if (input.repo.trim() && !REPO.test(input.repo.trim())) wrong.add("repo");
  input.links.forEach((link, index) => {
    if (!link.label.trim() || link.label.trim().length > LABEL_MAX) wrong.add(`label-${index}`);
    if (!isWebAddress(link.url.trim()) || link.url.trim().length > 500) wrong.add(`url-${index}`);
  });
  // Errors show after the first submit and then follow the typing (docs/DESIGN.md, "Forms").
  const field = (name: string, errorKey: string) => {
    const shown = submitted && wrong.has(name);
    return {
      props: { id: `${id}-${name}`, "data-field": name, "aria-invalid": shown, "aria-describedby": shown ? `${id}-${name}-error` : undefined },
      error: shown ? <p id={`${id}-${name}-error`} className="text-sm text-destructive">{t(`fieldError.${errorKey}`)}</p> : null,
    };
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    setSaveError(null);
    if (wrong.size > 0) {
      const first = Array.from(form.current?.querySelectorAll<HTMLElement>("[data-field]") ?? []).find((el) => wrong.has(el.dataset.field ?? ""));
      first?.focus();
      return;
    }
    setSaving(true);
    try {
      const saved = await saveProject(input, project?.id);
      toast.success(t(project ? "saved" : "created", { name: input.name.trim() }));
      onSaved(saved);
    } catch (error) {
      setSaveError(toSaveError(error)); // what was typed stays
    } finally {
      setSaving(false);
    }
  }

  const name = field("name", "name");
  const description = field("description", "description");
  const lead = field("lead", "lead");
  const members = field("members", "members");
  const repo = field("repo", "repo");

  return (
    <form ref={form} noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <Field htmlFor={name.props.id} label={t("name")} error={name.error}>
          <Input {...name.props} autoComplete="off" value={input.name} onChange={(event) => change({ name: event.target.value })} />
        </Field>
        <Field htmlFor={description.props.id} label={t("about")} error={description.error}>
          <textarea
            {...description.props}
            rows={3}
            className={cn(control, "py-2")}
            value={input.description}
            onChange={(event) => change({ description: event.target.value })}
          />
        </Field>
        <Field htmlFor={`${id}-status`} label={t("status")}>
          <Select id={`${id}-status`} value={input.status} onChange={(event) => change({ status: event.target.value as ProjectInput["status"] })}>
            {projectStatuses.map((status) => <option key={status} value={status}>{tStatus(status)}</option>)}
          </Select>
        </Field>

        {roster === "failed" ? (
          <div role="alert" className="flex flex-col items-start gap-2">
            <p className="text-destructive">{t("rosterFailed")}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => loadRoster()}>{t("retry")}</Button>
          </div>
        ) : (
          <>
            <Field htmlFor={lead.props.id} label={t("lead")} error={lead.error}>
              <Select {...lead.props} disabled={roster === "loading"} value={input.leadId} onChange={(event) => change({ leadId: event.target.value })}>
                <option value="" disabled>{t(roster === "loading" ? "rosterLoading" : "chooseLead")}</option>
                {people.map((person) => <option key={person.id} value={person.id}>{person.fullName} ({person.email.split("@")[0]})</option>)}
              </Select>
            </Field>
            {Array.isArray(roster) && (
              <fieldset className="flex min-w-0 flex-col gap-1.5" aria-describedby={members.props["aria-describedby"]}>
                <legend className="mb-1.5 font-medium">{t("members")}</legend>
                {others.length === 0 ? (
                  <p className="text-muted-foreground">{t(people.length === 0 ? "rosterEmpty" : "noOthers")}</p>
                ) : (
                  <ul className="max-h-56 overflow-y-auto rounded-control border border-input bg-card p-1">
                    {others.map((person, index) => (
                      <li key={person.id}>
                        <label className="flex cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 hover:bg-accent has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring pointer-coarse:min-h-11">
                          <input
                            type="checkbox"
                            data-field={index === 0 ? "members" : undefined}
                            className="size-4 shrink-0 accent-link outline-none"
                            checked={input.memberIds.includes(person.id)}
                            onChange={(event) =>
                              change({
                                memberIds: event.target.checked
                                  ? [...input.memberIds, person.id]
                                  : input.memberIds.filter((memberId) => memberId !== person.id),
                              })
                            }
                          />
                          <span translate="no" className="min-w-0 break-words">{person.fullName}</span>
                          <span translate="no" className="ml-auto text-sm text-muted-foreground">{person.email.split("@")[0]}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
                {members.error}
              </fieldset>
            )}
          </>
        )}

        <Field htmlFor={repo.props.id} label={t("repo")} error={repo.error}>
          <Input {...repo.props} autoComplete="off" placeholder="rmit-nct/Neo-Internal-Workspace" value={input.repo} onChange={(event) => change({ repo: event.target.value })} />
        </Field>

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1.5 font-medium">{t("links")}</legend>
          {input.links.map((link, index) => {
            const label = field(`label-${index}`, "label");
            const url = field(`url-${index}`, "url");
            return (
              <div key={index} role="group" aria-label={t("linkNumber", { number: index + 1 })} className="flex flex-col gap-3 rounded-box border p-3">
                <div className="flex items-end gap-2">
                  <Field htmlFor={`${id}-kind-${index}`} label={t("linkKind")} className="flex-1">
                    <Select id={`${id}-kind-${index}`} value={link.kind} onChange={(event) => changeLink(index, { kind: event.target.value as ProjectLink["kind"] })}>
                      {linkKinds.map((kind) => <option key={kind} value={kind}>{t(`kind.${kind}`)}</option>)}
                    </Select>
                  </Field>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title={t("removeLink", { number: index + 1 })}
                    aria-label={t("removeLink", { number: index + 1 })}
                    onClick={() => change({ links: input.links.filter((_, i) => i !== index) })}
                  >
                    <Trash className="size-5" aria-hidden />
                  </Button>
                </div>
                <Field htmlFor={label.props.id} label={t("linkLabel")} error={label.error}>
                  <Input {...label.props} autoComplete="off" value={link.label} onChange={(event) => changeLink(index, { label: event.target.value })} />
                </Field>
                <Field htmlFor={url.props.id} label={t("linkUrl")} error={url.error}>
                  <Input {...url.props} type="url" autoComplete="off" placeholder="https://" value={link.url} onChange={(event) => changeLink(index, { url: event.target.value })} />
                </Field>
              </div>
            );
          })}
          {input.links.length < LINKS_MAX && (
            <Button type="button" variant="outline" className="self-start" onClick={() => change({ links: [...input.links, { kind: "resource", label: "", url: "" }] })}>
              <Plus aria-hidden />
              {t("addLink")}
            </Button>
          )}
        </fieldset>
      </div>

      <div className="border-t">
        <p aria-live="polite" className="px-4 pt-3 font-medium text-destructive empty:hidden">
          {saveError ? t(`saveError.${saveError}`) : submitted && wrong.size > 0 ? t("checkFields", { count: wrong.size }) : ""}
        </p>
        <SheetFooter className="flex-row justify-end p-4">
          <Button type="button" variant="outline" onClick={onCancel}>{t("cancel")}</Button>
          <Button type="submit" aria-disabled={saving}>{t(saving ? "saving" : project ? "save" : "create")}</Button>
        </SheetFooter>
      </div>
    </form>
  );
}

const control =
  "w-full min-w-0 rounded-control border border-input bg-card px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-invalid:border-destructive";

function Select(props: ComponentProps<"select">) {
  return <select {...props} className={cn(control, "h-9 pointer-coarse:min-h-11")} />;
}

function Field({ htmlFor, label, error, className, children }: { htmlFor: string; label: string; error?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="font-medium">{label}</label>
      {children}
      {error}
    </div>
  );
}
