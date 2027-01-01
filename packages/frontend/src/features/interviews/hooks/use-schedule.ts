"use client";

import { useCallback, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useLoad } from "@/shared/hooks/use-load";
import { isStale, refusalOf, type Refusal } from "../models/problems";
import { fetchSchedule } from "../services/interview-service";

const QUIET_MS = 15_000; // the server allows 200 staff requests in 15 minutes

/**
 * The schedule, kept fresh: other staff and the applicants change it too. It is asked for again after every action and
 * when the person comes back to the page. A failed reload keeps the old schedule.
 */
export function useSchedule() {
  const { state, reload, retry } = useLoad(fetchSchedule, true);
  const askedAt = useRef(0);

  const refresh = useCallback(() => {
    askedAt.current = Date.now();
    reload();
  }, [reload]);

  useEffect(() => {
    askedAt.current = Date.now();
    const onReturn = () => {
      if (document.visibilityState === "visible" && Date.now() - askedAt.current > QUIET_MS) refresh();
    };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [refresh]);

  /** Runs one change. Returns null when it worked, or why not; the schedule is fresh again in both cases. */
  const run = useCallback(
    async (change: () => Promise<unknown>): Promise<Refusal | null> => {
      try {
        await change();
        refresh();
        return null;
      } catch (error) {
        const refusal = refusalOf(error);
        if (isStale(refusal)) refresh();
        return refusal;
      }
    },
    [refresh],
  );

  return { state, retry, refresh, run };
}
export type RunChange = ReturnType<typeof useSchedule>["run"];

/** Runs a small change that has no form of its own to show a problem in. */
export function useQuickChange(run: RunChange) {
  const t = useTranslations("interviews.problems");
  return useCallback(
    async (change: () => Promise<unknown>, done?: string): Promise<boolean> => {
      const refusal = await run(change);
      if (refusal) toast.error(t(refusal));
      else if (done) toast.success(done);
      return refusal === null;
    },
    [run, t],
  );
}
