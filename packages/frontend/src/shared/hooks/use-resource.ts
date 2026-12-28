"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, type ApiFailure } from "@/shared/lib/api";

export type ResourceState<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error"; failure: ApiFailure };

/** Loads something from the API. `load` must be stable (module level or useCallback): a new one loads again. */
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<ResourceState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    // On a reload the old data stays on screen until the new data arrives.
    setState((current) => (current.status === "ready" ? current : { status: "loading" }));
    load(controller.signal).then(
      (data) => !controller.signal.aborted && setState({ status: "ready", data }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", failure: error instanceof ApiError ? error.failure : "failed" });
      },
    );
    return () => controller.abort();
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, reload };
}
