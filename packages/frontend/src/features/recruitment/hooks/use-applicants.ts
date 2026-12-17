"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { fetchApplicantList, type ApplicantListResult } from "../services/recruitment-service";

export type ApplicantsState =
  | { status: "loading" }
  | ({ status: "ready" } & ApplicantListResult)
  | { status: "error"; failure: ApiFailure };

/** Loads the applicants this account may see. `retry` loads them again, for example after signing in. */
export function useApplicants() {
  const [state, setState] = useState<ApplicantsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    fetchApplicantList(controller.signal).then(
      (result) => setState({ status: "ready", ...result }),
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
