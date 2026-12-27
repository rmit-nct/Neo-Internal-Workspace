"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, type ApiFailure } from "@/shared/lib/api";

export type LoadState<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error"; failure: ApiFailure };

/**
 * Loads something when the page opens. `load` must be a function that stays the same between renders
 * (write it outside the component). `reload` asks again and keeps the old data on the page meanwhile;
 * `setData` replaces it with an answer the page already has, or changes a part of it. With `keepOldData`, a reload that fails changes
 * nothing: a form must not disappear, with everything typed in it, because of one lost request.
 */
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, keepOldData = false) {
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => !controller.signal.aborted && setState({ status: "ready", data }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const failed = { status: "error", failure: error instanceof ApiError ? error.failure : "failed" } as const;
        setState((current) => (keepOldData && current.status === "ready" ? current : failed));
      },
    );
    return () => controller.abort();
  }, [load, keepOldData, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);
  const setData = useCallback(
    (next: T | ((current: T) => T)) =>
      setState((current) => {
        if (!(next instanceof Function)) return { status: "ready", data: next };
        return current.status === "ready" ? { status: "ready", data: next(current.data) } : current;
      }),
    [],
  );
  return { state, reload, retry, setData };
}
