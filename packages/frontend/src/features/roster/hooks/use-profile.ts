"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { fetchProfile } from "../services/roster-service";
import type { Member } from "../models/member";

export type ProfileState =
  | { status: "loading" }
  | { status: "ready"; profile: Member }
  | { status: "error"; failure: ApiFailure };

/** Loads the signed-in account's own roster entry. "notFound" means it is not on this semester's roster. */
export function useProfile() {
  const [state, setState] = useState<ProfileState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    fetchProfile(controller.signal).then(
      (profile) => setState({ status: "ready", profile }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", failure: error instanceof ApiError ? error.failure : "failed" });
      },
    );
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
