"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchRounds } from "../services/recruitment-service";
import type { RoundsStatus } from "../models/review";

/** Where each round stands (result date, hold warning). Failing quietly is fine: the notice is extra, not the work. */
export function useRounds() {
  const [rounds, setRounds] = useState<RoundsStatus | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchRounds(controller.signal).then(setRounds, () => {
      if (!controller.signal.aborted) setRounds(null);
    });
    return () => controller.abort();
  }, [attempt]);

  /** Ask again, for example after a decision changed the counts. */
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { rounds, reload };
}
