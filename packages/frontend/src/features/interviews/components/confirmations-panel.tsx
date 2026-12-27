"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/shared/ui/button";
import { useWhen } from "../hooks/use-when";
import { outcomes, type ConfirmationResults, type Outcome } from "../models/confirmations";
import { isStale, refusalOf, type Refusal } from "../models/problems";
import { confirmationPlan, isBooked } from "../models/schedule-rules";
import type { BookedSlot, Slot } from "../models/schedule";
import { sendConfirmations } from "../services/interview-service";
import { Panel, PanelSection } from "./panel";
import { Problem } from "./problem";

type Result = { results: ConfirmationResults; names: Map<string, string> };

/**
 * The emails with the time and the room. First who gets one and who does not and why, then what happened to each. With
 * `only`, it is about that one slot.
 */
export function ConfirmationsPanel({ slots, only, isAdmin, refresh, onClose }: { slots: Slot[]; only?: string; isAdmin: boolean; refresh: () => void; onClose: () => void }) {
  const t = useTranslations("interviews.confirm");
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const { ready, skipped } = confirmationPlan(slots.filter(isBooked).filter((slot) => !only || slot.id === only));

  async function send() {
    if (sending) return;
    const people = ready.slice(0, 200).map((slot) => slot.booking);
    setSending(true);
    setRefusal(null);
    try {
      const results = await sendConfirmations(people.map((person) => person.applicationId));
      setResult({ results, names: new Map(people.map((person) => [person.applicationId, person.name])) });
      refresh();
    } catch (error) {
      const problem = refusalOf(error);
      setRefusal(problem);
      if (isStale(problem) || problem === "failed") refresh(); // some may have gone out
    }
    setSending(false);
  }

  return (
    <Panel
      title={t(result ? "resultTitle" : "title")}
      description={t(result ? "resultDescription" : "description")}
      slotId={only}
      onClose={() => !sending && onClose()}
      footer={
        result ? (
          <Button className="self-start" onClick={onClose}>{t("close")}</Button>
        ) : (
          <>
            {sending && <p role="status">{t("wait")}</p>}
            <Problem refusal={refusal === "failed" ? null : refusal}>{refusal === "failed" && t("lost")}</Problem>
            {ready.length > 0 && (
              <Button className="self-start" aria-busy={sending || undefined} onClick={() => void send()}>
                {sending ? t("sending") : t("send", { count: ready.length })}
              </Button>
            )}
          </>
        )
      }
    >
      {result ? (
        <Results {...result} isAdmin={isAdmin} />
      ) : (
        <>
          <PanelSection title={t("ready", { count: ready.length })}>
            {ready.length > 0 ? <People slots={ready} /> : <p className="text-muted-foreground">{t("nobody")}</p>}
          </PanelSection>
          {(["noRoom", "over", "unconfirmed"] as const).map(
            (reason) =>
              skipped[reason].length > 0 && (
                <PanelSection key={reason} title={t(`skipped.${reason}.title`, { count: skipped[reason].length })}>
                  <p className="text-muted-foreground">{t(`skipped.${reason}.why`)}</p>
                  <People slots={skipped[reason]} />
                </PanelSection>
              ),
          )}
          {isAdmin && (
            <Link href="/admin/emails?email=interviewConfirmation" className="self-start text-link underline underline-offset-4">
              {t("template")}
            </Link>
          )}
        </>
      )}
    </Panel>
  );
}

function People({ slots }: { slots: BookedSlot[] }) {
  const t = useTranslations("interviews.confirm");
  const when = useWhen();
  return (
    <ul className="flex flex-col gap-1.5">
      {slots.map((slot) => (
        <li key={slot.id} className="flex flex-wrap justify-between gap-x-4">
          <span>
            <span translate="no" className="font-medium">{slot.booking.name}</span>
            {slot.booking.mailNeedsUpdate && <span className="text-muted-foreground"> ({t("update")})</span>}
          </span>
          <span className="tabular text-muted-foreground">{when.slot(slot)}{slot.room && <span translate="no">, {slot.room}</span>}</span>
        </li>
      ))}
    </ul>
  );
}

function Results({ results, names, isAdmin }: Result & { isAdmin: boolean }) {
  const t = useTranslations("interviews.confirm.outcomes");
  const groups = outcomes
    .map((outcome) => ({ outcome, people: results.filter((r) => r.outcome === outcome) }))
    .filter(({ people }) => people.length > 0);
  const explain = (outcome: Outcome) => t(outcome === "unconfirmed" && !isAdmin ? "unconfirmed.whyManager" : `${outcome}.why`);
  return (
    <div role="status" className="flex flex-col gap-6">
      {groups.map(({ outcome, people }) => (
        <PanelSection key={outcome} title={t(`${outcome}.title`, { count: people.length })}>
          <p className="text-muted-foreground">{explain(outcome)}</p>
          <ul translate="no" className="flex flex-col gap-1">
            {people.map(({ applicationId }) => (
              <li key={applicationId} className="font-medium">{names.get(applicationId)}</li>
            ))}
          </ul>
        </PanelSection>
      ))}
    </div>
  );
}
