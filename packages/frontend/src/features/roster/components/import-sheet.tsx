"use client";

import { useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { FileCsv, WarningCircle, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ApiError } from "@/shared/lib/api";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/shared/ui/sheet";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { confirmImport, previewImport } from "../services/roster-service";
import type { PreviewRow } from "../models/member";

const HEADER = "full_name,email,department";
const MAX_BYTES = 256 * 1024; // the server's limit; checked here so a large file is refused before it is sent

type FileError = "type" | "size" | "encoding" | "content" | "changed" | "signin" | "forbidden" | "rateLimited" | "failed";
type Step =
  | { name: "choose"; error?: FileError }
  | { name: "checking" }
  | { name: "preview" | "saving"; fileName: string; csv: string; rows: PreviewRow[]; error?: FileError };

function toFileError(error: unknown): FileError {
  if (!(error instanceof ApiError)) return "failed";
  if (error.status === 400) return "content";
  if (error.status === 409) return "changed";
  if (error.status === 413) return "size";
  return error.failure === "notFound" ? "failed" : error.failure;
}

// Two-step import (docs/DESIGN.md, "Two-step import"): choose and preview, then confirm.
export function ImportSheet({
  open,
  onOpenChange,
  onImported,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
  /** The button that opened the panel; keyboard focus goes back to it. */
  returnFocus: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("roster.import");
  const tUi = useTranslations("ui");
  const [step, setStep] = useState<Step>({ name: "choose" });
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Closing the panel or choosing again makes an older answer worthless; only the latest one may show.
  const latest = useRef(0);

  function changeOpen(next: boolean) {
    if (step.name === "saving") return; // wait for the result, so it is never lost
    latest.current++;
    setStep({ name: "choose" });
    onOpenChange(next);
  }

  async function check(file: File) {
    const request = ++latest.current;
    if (!file.name.toLowerCase().endsWith(".csv")) return setStep({ name: "choose", error: "type" });
    if (file.size > MAX_BYTES) return setStep({ name: "choose", error: "size" });
    setStep({ name: "checking" });
    let next: Step;
    try {
      const bytes = await file.arrayBuffer();
      let csv: string;
      try {
        csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        if (request === latest.current) setStep({ name: "choose", error: "encoding" });
        return;
      }
      next = { name: "preview", fileName: file.name, csv, rows: await previewImport(csv) };
    } catch (error) {
      next = { name: "choose", error: toFileError(error) };
    }
    if (request === latest.current) setStep(next);
  }

  async function save() {
    if (step.name !== "preview") return;
    setStep({ ...step, name: "saving", error: undefined });
    try {
      const added = await confirmImport(step.csv);
      toast.success(t("done", { count: added }));
      setStep({ name: "choose" });
      onOpenChange(false);
      onImported();
    } catch (error) {
      setStep({ ...step, name: "preview", error: toFileError(error) });
    }
  }

  const rows = "rows" in step ? step.rows : null;
  const count = (status: PreviewRow["status"]) => rows?.filter((row) => row.status === status).length ?? 0;
  const errors = count("error");
  const fresh = count("new");
  const error = "error" in step ? step.error : undefined;
  const busy = step.name === "checking" || step.name === "saving";

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetContent showCloseButton={false} className="w-full gap-0 sm:max-w-2xl" aria-busy={busy}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <SheetHeader className="surface-tile relative border-b p-5 pr-14">
          <SheetTitle className="text-xl font-bold">{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
          {/* Inside the navy tile, so it takes the tile's light colours. */}
          <SheetClose asChild>
            <Button variant="ghost" size="icon" title={tUi("close")} aria-label={tUi("close")} className="absolute top-3 right-3">
              <X className="size-5" aria-hidden />
            </Button>
          </SheetClose>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = ""; // so the same file can be chosen again after it is fixed
              if (file) void check(file);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files[0];
              if (file && !busy) void check(file);
            }}
            className={cn(
              "flex flex-col items-center gap-1 rounded-box border border-dashed border-input p-5 text-center transition-colors duration-(--duration-fast) hover:bg-accent disabled:opacity-50",
              dragging && "bg-accent",
            )}
          >
            <FileCsv className="size-8 text-link" aria-hidden />
            <span className="font-semibold">{t(rows ? "chooseOther" : "choose")}</span>
            <span className="text-sm text-muted-foreground">{"fileName" in step ? step.fileName : t("drop")}</span>
          </button>

          {!rows && (
            <p className="text-sm text-muted-foreground">
              {t("rule")} <code translate="no" className="inline-block text-foreground">{HEADER}</code>
            </p>
          )}
          {step.name === "checking" && <p role="status">{t("checking")}</p>}
          {error && (
            <p role="alert" className="flex items-start gap-2 font-medium text-destructive">
              <WarningCircle className="mt-0.5 size-5 shrink-0" weight="fill" aria-hidden />
              {t(`fileError.${error}`)}
            </p>
          )}

          {rows && (
            <>
              <div role="status">
                <p className="tabular font-semibold">{t("summary", { fresh, existing: count("existing"), errors })}</p>
                {errors > 0 && <p className="text-sm text-muted-foreground">{t("fix")}</p>}
                {errors === 0 && fresh === 0 && <p className="text-sm text-muted-foreground">{t("nothingNew")}</p>}
              </div>
              <PreviewTable rows={rows} />
            </>
          )}
        </div>

        {rows && (
          <SheetFooter className="flex-row justify-end border-t p-4">
            <Button variant="outline" disabled={busy} onClick={() => changeOpen(false)}>
              {t("cancel")}
            </Button>
            {/* Locked while a row is wrong or nobody is new; the summary above says why. The server checks again. */}
            <Button disabled={busy || errors > 0 || fresh === 0} onClick={() => void save()}>
              {step.name === "saving" ? t("saving") : t("confirm", { count: fresh })}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

function PreviewTable({ rows }: { rows: PreviewRow[] }) {
  const t = useTranslations("roster.import");
  // Rows to fix come first, so none is missed in a long file. Sorting is stable: file order stays otherwise.
  const ordered = [...rows].sort((a, b) => Number(b.status === "error") - Number(a.status === "error"));
  return (
    <Table>
      <TableCaption className="sr-only">{t("caption")}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t("row")}</TableHead>
          <TableHead>{t("member")}</TableHead>
          <TableHead>{t("department")}</TableHead>
          <TableHead>{t("result")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ordered.map((row) => (
          <TableRow key={row.row}>
            <TableCell className="tabular align-top">{row.row}</TableCell>
            <TableCell className="align-top whitespace-normal sm:min-w-52">
              <span translate="no" className="block font-medium break-words">{row.fullName || t("noName")}</span>
              <span translate="no" className="block text-sm break-all text-muted-foreground">{row.email}</span>
            </TableCell>
            <TableCell translate="no" className="align-top break-all whitespace-normal">{row.dept}</TableCell>
            <TableCell className="align-top whitespace-normal">
              {row.error ? (
                <span className="flex items-start gap-1.5 text-sm font-medium text-destructive">
                  <WarningCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
                  {t(`rowError.${row.error}`)}
                </span>
              ) : (
                <span className={cn("text-sm", row.status === "existing" && "text-muted-foreground")}>
                  {t(row.status === "existing" ? "existing" : "new")}
                </span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
