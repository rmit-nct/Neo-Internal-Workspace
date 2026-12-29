"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { fetchMembers } from "../services/roster-service";
import type { Member } from "../models/member";

export type MembersState =
  | { status: "loading" }
  | { status: "ready"; members: Member[] }
  | { status: "error"; failure: ApiFailure };

/** Loads the roster this account may see. `reload` loads it again, for example after an import. */
export function useMembers() {
  const [state, setState] = useState<MembersState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    // After an import the old list stays on screen until the new one arrives.
    setState((current) => (current.status === "ready" ? current : { status: "loading" }));
    fetchMembers(controller.signal).then(
      (members) => setState({ status: "ready", members }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", failure: error instanceof ApiError ? error.failure : "failed" });
      },
    );
    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, reload };
}
