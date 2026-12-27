"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarCheck, CheckCircle } from "@phosphor-icons/react";
import { Button } from "@/shared/ui/button";
import { PublicFrame } from "../components/public-frame";
import { TimeChoice } from "../components/time-choice";
import { useMyInterview, type ChoiceResult } from "../hooks/use-my-interview";
import { useWhen } from "../hooks/use-when";
import type { MyInterview } from "../models/my-interview";

// /interview#<key> (docs/spec/SPEC-interview-slots.md): an applicant chooses a time through their personal link.
export function MyInterviewView() {
  const t = useTranslations("myInterview");
  const { state, retry, choose } = useMyInterview();

  return (
    <PublicFrame>
      {state.status === "loading" && <p role="status" aria-busy="true" className="text-md">{t("loading")}</p>}
      {(state.status === "noToken" || state.status === "broken") && (
        <Message title={t(`${state.status}.title`)} text={t(`${state.status}.text`)} />
      )}
      {(state.status === "busy" || state.status === "failed") && (
        <Message title={t("failedTitle")} text={t(state.status)}>
          <Button size="lg" onClick={retry}>{t("retry")}</Button>
        </Message>
      )}
      {state.status === "ready" && <Interview interview={state.interview} onChoose={choose} />}
    </PublicFrame>
  );
}

function Message({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="max-w-[60ch] text-md">{text}</p>
      {children}
    </div>
  );
}

function Interview({ interview, onChoose }: { interview: MyInterview; onChoose: (slotId: string) => Promise<ChoiceResult> }) {
  const t = useTranslations("myInterview");
  const when = useWhen();
  const { name, departments, slotDeadlineAt, canChange, mySlot } = interview;
  const [justSaved, setJustSaved] = useState(false);
  const card = useRef<HTMLHeadingElement>(null);

  // The button that was pressed is gone after saving, so focus and the screen go to the saved time.
  useEffect(() => {
    if (!justSaved) return;
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: "center" });
  }, [justSaved, mySlot?.id]);

  async function choose(slotId: string) {
    setJustSaved(false);
    const result = await onChoose(slotId);
    if (result === "saved") setJustSaved(true);
    return result;
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold break-words">
          {name ? t.rich("greeting", { name, n: (text) => <span translate="no">{text}</span> }) : t("greetingNoName")}
        </h1>
        <p className="max-w-[60ch] text-md">{t("intro", { departments: when.departments(departments), count: departments.length })}</p>
        {canChange && slotDeadlineAt && (
          <p className="max-w-[60ch] text-md">
            {t.rich(mySlot ? "changeUntil" : "chooseUntil", { deadline: when.moment(slotDeadlineAt), b: (text) => <strong className="font-semibold">{text}</strong> })}
          </p>
        )}
      </div>

      {mySlot && (
        <section className="surface-tile flex items-start gap-4 rounded-box border p-5">
          <CalendarCheck className="mt-0.5 size-7 shrink-0 text-link" weight="fill" aria-hidden />
          <div className="flex flex-col gap-1">
            <h2 ref={card} tabIndex={-1} className="text-md font-medium text-muted-foreground outline-none">{t("mySlot")}</h2>
            <p className="text-lg font-semibold">{when.slot(mySlot)}</p>
            {mySlot.room !== null ? (
              <>
                <p className="text-md">
                  {t.rich("room", { room: mySlot.room, b: (text) => <strong translate="no" className="font-semibold break-words">{text}</strong> })}
                </p>
                <p className="text-base text-muted-foreground">{t("confirmed")}</p>
              </>
            ) : (
              new Date(mySlot.startsAt) > new Date() && <p className="text-base text-muted-foreground">{t("roomLater")}</p>
            )}
            <div role="status">
              {justSaved && (
                <p className="mt-2 flex items-center gap-2 text-md font-medium text-link">
                  <CheckCircle className="size-5 shrink-0" weight="fill" aria-hidden />
                  {t("saved")}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {canChange ? <TimeChoice interview={interview} onChoose={choose} /> : <Closed interview={interview} />}
    </>
  );
}

/** Why nothing can be chosen, and what happens next. */
function Closed({ interview: { closedReason, mySlot, slotDeadlineAt } }: { interview: MyInterview }) {
  const t = useTranslations("myInterview.closed");
  const when = useWhen();
  const deadline = slotDeadlineAt ? when.moment(slotDeadlineAt) : "";
  const next = closedReason === "deadlinePassed" ? (mySlot ? "nextRoom" : "nextNoSlot") : closedReason === "noDeadline" && !mySlot ? "nextWait" : "nextHelp";
  return (
    <div className="flex max-w-[60ch] flex-col gap-2 rounded-box border bg-card p-5 text-md">
      <p className="font-semibold">{t(closedReason ?? "noDeadline", { deadline })}</p>
      <p>{t(next)}</p>
    </div>
  );
}
