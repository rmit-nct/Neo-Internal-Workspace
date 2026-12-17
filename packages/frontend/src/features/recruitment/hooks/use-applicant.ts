"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { fetchApplicant } from "../services/recruitment-service";
import type { Applicant } from "../models/applicant";

export type ApplicantState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; applicant: Applicant }
  | { status: "error"; failure: ApiFailure };

/** Loads one full application when `id` is set (the panel is open). */
export function useApplicant(id: string | null) {
  const [state, setState] = useState<ApplicantState>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading" });
    fetchApplicant(id, controller.signal).then(
      (applicant) => setState({ status: "ready", applicant }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", failure: error instanceof ApiError ? error.failure : "failed" });
      },
    );
    return () => controller.abort();
  }, [id, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
