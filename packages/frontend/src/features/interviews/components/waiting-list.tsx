"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CaretDown } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { useWhen } from "../hooks/use-when";
import type { WaitingPerson } from "../models/schedule";
import { PersonName } from "./slot-cells";

const FIRST = 4;

/**
 * Everyone who passed the CV round and has no slot. Those who cannot choose anything come first. While people can still
 * choose by themselves the list is folded, so the schedule comes first; it opens when staff have to do something.
 */
export function WaitingList({ people, deadlinePassed, onBook }: { people: WaitingPerson[]; deadlinePassed: boolean; onBook: (person: WaitingPerson) => void }) {
  const t = useTranslations("interviews.waiting");
  const when = useWhen();
  const [all, setAll] = useState(false);
  if (people.length === 0) return null;
  const stuck = people.filter((person) => person.freeSlots === 0).length;
  const urgent = deadlinePassed || stuck > 0;
  const sorted = [...people].sort((a, b) => Number(a.freeSlots > 0) - Number(b.freeSlots > 0) || a.name.localeCompare(b.name, "vi"));
  const shown = all ? sorted : sorted.slice(0, FIRST);

  return (
    <details open={urgent} className="group/waiting rounded-box border bg-card">
      <summary className="flex cursor-pointer items-center gap-3 rounded-box px-4 py-3 md:px-5 [&::-webkit-details-marker]:hidden">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-md font-semibold">{t("title", { count: people.length })}</h2>
          <span className="text-muted-foreground">
            {deadlinePassed ? t("over") : stuck > 0 ? t("stuck", { count: stuck }) : t("canChoose")}
          </span>
        </div>
        <CaretDown aria-hidden className="ml-auto size-4 shrink-0 transition-transform duration-(--duration-fast) group-open/waiting:rotate-180" />
      </summary>
      <div className="px-4 pb-4 md:px-5">
      <ul className="grid gap-x-8 lg:grid-cols-2">
        {shown.map((person) => {
          const none = person.freeSlots === 0;
          const canBook = person.cvResultSent && person.freeSlots + person.freeBackupSlots > 0;
          return (
            <li key={person.applicationId} className="flex items-center justify-between gap-3 border-b py-2">
              <div className="min-w-0">
                <PersonName person={person} />
                <p className="text-sm text-muted-foreground">
                  <span translate="no" className="tabular">{person.sid}</span>, {when.departments(person.departments)}
                </p>
                <p className={cn("text-sm", none ? "font-medium" : "text-muted-foreground")}>
                  {t("suit", { count: person.freeSlots })} {person.freeBackupSlots > 0 && t("backup", { count: person.freeBackupSlots })}
                </p>
                {!person.cvResultSent && <p className="text-sm text-muted-foreground">{t("linkNotSent")}</p>}
              </div>
              {canBook && (
                <Button variant="outline" size="sm" onClick={() => onBook(person)} aria-label={t("bookName", { name: person.name })}>
                  {t("book")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {people.length > FIRST && (
        <Button variant="link" size="sm" className="mt-2 px-0" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t("fewer") : t("all", { count: people.length })}
        </Button>
      )}
      </div>
    </details>
  );
}
