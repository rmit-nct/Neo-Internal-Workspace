"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowSquareOut, X } from "@phosphor-icons/react";
import { formatDate, initials } from "@/shared/lib/format";
import { Skeleton } from "@/shared/ui/skeleton";
import { Button } from "@/shared/ui/button";
import { StatusMark } from "@/shared/components/status-mark";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/ui/sheet";
import { chosenDepartments, positionDepartment, scopeToDepartment, type Applicant, type Department, type Position } from "../models/applicant";
import { useApplicant } from "../hooks/use-applicant";
import { CvSection } from "./cv-section";
import { CvDecisions, InterviewDecisions, type ReviewControls } from "./review-sections";

// The detail panel (R2): decisions first (the reason Admin opened it), then the CV, then the application.
// It loads the full record itself when `id` is set. Focus: on open it goes to the applicant's name, never to a
// decision button, so a stray Enter cannot approve anyone. On close it returns to the row that opened the panel.
export function ApplicantDetailSheet({
  id,
  cvBytes,
  scope,
  review,
  onClose,
  onCloseAutoFocus,
}: {
  id: string | null;
  cvBytes: number | null;
  /** A manager's department: only its status shows. Null for Admin. */
  scope: Department | null;
  /** The decisions of both rounds and the handlers that save them. Null while the list has not loaded. */
  review: ReviewControls | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { state, retry } = useApplicant(id);

  // The title element changes when the record arrives (loading title, then the applicant's name). Focus follows,
  // so it never falls back to the panel itself; it still goes to the name and not to a button.
  useEffect(() => {
    if (state.status === "ready") titleRef.current?.focus();
  }, [state.status]);
  const t = useTranslations("applicants");
  const tUi = useTranslations("ui");
  return (
    <Sheet open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 overscroll-contain sm:max-w-140"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        {state.status === "ready" ? (
          <SheetBody key={id}
            applicant={scopeToDepartment({ ...state.applicant, cv: { ...state.applicant.cv, sizeBytes: cvBytes }, decisions: review?.summary.decisions ?? state.applicant.decisions }, scope)}
              review={review && { ...review, notes: state.applicant.notes.interview }}
            titleRef={titleRef}
          />
        ) : (
          // Loading and failure still need a title and a close button, for screen readers and the keyboard.
          <div className="flex flex-col gap-4 p-5">
            <SheetHeader className="p-0">
              <SheetTitle ref={titleRef} tabIndex={-1} className="text-xl outline-none">
                {t("detail.heading")}
              </SheetTitle>
              <SheetDescription className="sr-only">{t("detail.description")}</SheetDescription>
            </SheetHeader>
            {state.status === "error" ? (
              <div role="alert" className="flex flex-col items-start gap-2">
                <p className="font-semibold">
                  {state.failure === "notFound" ? t("detail.notFound.title") : t(`error.${state.failure}.title`)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {state.failure === "notFound" ? t("detail.notFound.hint") : t(`error.${state.failure}.hint`)}
                </p>
                <div className="flex gap-2">
                  {state.failure !== "notFound" && state.failure !== "forbidden" && (
                    <Button variant="outline" onClick={retry}>{t("retry")}</Button>
                  )}
                  <SheetClose asChild>
                    <Button variant="outline">{tUi("close")}</Button>
                  </SheetClose>
                </div>
              </div>
            ) : (
              <div role="status" aria-busy="true" className="flex flex-col gap-3">
                <span className="sr-only">{t("detail.loading")}</span>
                <Skeleton aria-hidden className="h-14 rounded-box" />
                <Skeleton aria-hidden className="h-40 rounded-box" />
                <Skeleton aria-hidden className="h-24 rounded-box" />
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function SheetBody({
  applicant,
  review,
  titleRef,
}: {
  applicant: Applicant;
  review: ReviewControls | null;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const t = useTranslations("applicants.detail");
  const tDept = useTranslations("department");
  const tUi = useTranslations("ui");
  const locale = useLocale();
  const [flag, setFlag] = useState(applicant.spam ? "flagged" : "idle");
  async function flagSpam() {
    setFlag("saving");
    try {
      const response = await fetch("/api/phase1/staff/applications/" + applicant.id + "/spam", { method: "PUT" });
      if (!response.ok) throw Error();
      setFlag("flagged");
    } catch { setFlag("error"); }
  }
  const notProvided = t("notProvided");
  const chosen = chosenDepartments(applicant);
  const bothChoicesOneDepartment =
    applicant.choice2 !== null && positionDepartment[applicant.choice1] === positionDepartment[applicant.choice2];

  return (
    <>
      {/* Pinned: the header sits outside the scrolling body, so name and decisions stay in view. It is a navy
          tile like the page band; the close button lives inside it so it takes the tile's colours. */}
      <SheetHeader className="surface-tile relative gap-3 px-5 pt-5 pb-4 pr-14">
        <SheetClose className="absolute top-3 right-3 inline-flex size-9 items-center justify-center rounded-control text-muted-foreground transition-colors duration-(--duration-fast) hover:bg-accent hover:text-foreground pointer-coarse:size-11">
          <X className="size-5" aria-hidden />
          <span className="sr-only">{tUi("close")}</span>
        </SheetClose>
        <div className="flex items-center gap-3">
          <Avatar aria-hidden className="size-12">
            <AvatarFallback className="bg-accent text-md font-semibold text-foreground">{initials(applicant.fullName)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col gap-0.5">
            {/* Focus lands here on open (so a stray Enter cannot decide); it is not a control, so no ring. */}
            <SheetTitle ref={titleRef} tabIndex={-1} translate="no" className="truncate text-xl outline-none">
              {applicant.fullName}
            </SheetTitle>
            <SheetDescription className="flex flex-wrap gap-x-3 gap-y-0.5">
              <span translate="no">{applicant.email}</span>
              <span>{t("submittedOn", { date: formatDate(applicant.submittedOn, locale) })}</span>
            </SheetDescription>
          </div>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-2" aria-label={t("decisions")}>
          {chosen.map((department) => {
            const decision = applicant.decisions[department];
            return (
              decision && (
                <li key={department} className="flex items-center gap-1.5 text-sm">
                  <span translate="no" className="font-medium text-muted-foreground">{tDept(department)}</span>
                  <StatusMark
                    status={decision.status}
                    surface="tile"
                  />
                </li>
              )
            );
          })}
        </ul>
        {/* Both choices in one department make one decision; say so once, next to the status. */}
        {bothChoicesOneDepartment && (
          <p className="text-sm text-muted-foreground">
            {t("oneDecision", { department: tDept(positionDepartment[applicant.choice1]) })}
          </p>
        )}
        <Button variant="outline" disabled={flag === "saving" || flag === "flagged"} onClick={flagSpam}>
          {t(flag === "flagged" ? "spamFlagged" : "markSpam")}
        </Button>
        {flag === "error" && <p role="alert">{t("spamError")}</p>}
      </SheetHeader>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="flex flex-col gap-8 p-5">
          {/* The current round first: once there is an interview, the CV decisions are history. */}
          {review && review.summary.interview.departments.length > 0 && (
            <Section i={0} title={t("interview")}>
              <InterviewDecisions controls={review} />
            </Section>
          )}
          {review && (
            <Section i={1} title={t("decisions")}>
              <CvDecisions controls={review} />
            </Section>
          )}
          <Section i={1} title={t("cv")}>
            <CvSection applicant={applicant} />
          </Section>

          <Section i={2} title={t("choices")}>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ChoiceItem label={t("firstChoice")} position={applicant.choice1} />
              {applicant.choice2 && <ChoiceItem label={t("secondChoice")} position={applicant.choice2} />}
            </dl>
          </Section>

          <Section i={3} title={t("personal")}>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              <Field label={t("studentEmail")}>{applicant.email}</Field>
              <Field label={t("dateOfBirth")}>
                <span className="tabular">{formatDate(applicant.dateOfBirth, locale)}</span>
              </Field>
              <Field label={t("phone")}>
                <span className="tabular">{applicant.phone}</span>
              </Field>
              <Field label={t("facebook")}>
                {applicant.facebook ? (
                  <a
                    href={applicant.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-link underline-offset-4 hover:underline"
                  >
                    {applicant.facebook.replace(/^https?:\/\//, "")}
                  </a>
                ) : (
                  <span className="text-muted-foreground">{notProvided}</span>
                )}
              </Field>
            </dl>
          </Section>

          <Section i={4} title={t("study")}>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
              <Field label={t("school")}>{applicant.school}</Field>
              <Field label={t("major")}>{applicant.major}</Field>
              <Field label={t("semester")}>
                <span className="tabular">{applicant.semester}</span>
              </Field>
            </dl>
          </Section>

          <Section i={5} title={t("answers")}>
            <dl className="flex flex-col gap-4">
              <Answer label={t("motivation")}>{applicant.answers.motivation}</Answer>
              <Answer label={t("expectations")}>{applicant.answers.expectations}</Answer>
              <Answer label={t("questions")}>{applicant.answers.questions ?? <span className="text-muted-foreground">{notProvided}</span>}</Answer>
            </dl>
          </Section>

          {applicant.portfolioUrl && (
            <Section i={6} title={t("portfolio")}>
              <a
                href={applicant.portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-link underline-offset-4 hover:underline"
              >
                {t("openPortfolio")}
                <ArrowSquareOut className="size-4" aria-hidden />
              </a>
            </Section>
          )}

          <Section i={7} title={t("consent")}>
            <p className="text-sm">{t("consentGiven", { date: formatDate(applicant.consentOn, locale) })}</p>
          </Section>
        </div>
      </div>
    </>
  );
}

// Sections rise in one after another when the panel opens (hierarchy: decisions first, then the CV).
function Section({ i, title, children }: { i: number; title: string; children: React.ReactNode }) {
  return (
    <section className="animate-rise flex flex-col gap-3" style={{ "--i": i + 1 } as React.CSSProperties}>
      <h3 className="text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function Answer({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm font-medium">{label}</dt>
      <dd className="max-w-[70ch] text-md text-foreground">{children}</dd>
    </div>
  );
}

function ChoiceItem({ label, position }: { label: string; position: Position }) {
  const tPos = useTranslations("position");
  const tDept = useTranslations("department");
  const name = tPos(position);
  const department = tDept(positionDepartment[position]);
  return (
    <div className="flex flex-col gap-0.5 rounded-control border p-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd translate="no" className="font-medium">
        {name}
        {department !== name && <span className="font-normal text-muted-foreground"> ({department})</span>}
      </dd>
    </div>
  );
}
