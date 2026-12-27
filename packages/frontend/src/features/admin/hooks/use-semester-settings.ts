"use client";

import { useCallback, useState } from "react";
import { lockedDates, type ResultDate } from "../models/locked-dates";
import type { Semester } from "../models/semester";
import { fetchRetention, fetchRounds, fetchSemester } from "../services/admin-service";
import { useLoad } from "@/shared/hooks/use-load";

/** Everything the settings page works on: the semester, which result dates are locked, and the retention status. */
export function useSemesterSettings() {
  const semester = useLoad(fetchSemester, true);
  const rounds = useLoad(fetchRounds);
  const retention = useLoad(fetchRetention);
  const [refusedDates, setRefusedDates] = useState<string[]>([]); // locked while the page was open

  // The rounds and the retention status decide whether a date is a field or text. Waiting for them keeps a field
  // from turning into text under someone's hands. If one of them fails, the server still refuses a locked date.
  const settling = [rounds, retention].some(({ state }) => state.status === "loading");
  const state = semester.state.status === "ready" && settling ? ({ status: "loading" } as const) : semester.state;

  const known = lockedDates(
    rounds.state.status === "ready" ? rounds.state.data.rounds : [],
    retention.state.status === "ready" ? retention.state.data.reasons : [],
  );
  const locked = (["cvResultAt", "interviewResultAt"] as ResultDate[]).filter(
    (field) => known.includes(field) || refusedDates.includes(field),
  );

  const { setData, reload: reloadSemester } = semester;
  const { reload: reloadRetention } = retention;

  const onSaved = useCallback(
    (saved: Semester) => {
      setData(saved);
      reloadRetention(); // a new last day of registration can open or close the round
    },
    [setData, reloadRetention],
  );
  const onRefused = useCallback(
    (status: number, namedFields: string[]) => {
      if (status === 409) setRefusedDates((current) => [...current, ...namedFields]);
      reloadSemester();
    },
    [reloadSemester],
  );

  return { state, retry: semester.retry, locked, onSaved, onRefused, retention };
}
