"use client";

import { useEffect, useState } from "react";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { fetchStaffMe } from "../services/recruitment-service";
import type { Staff } from "../models/staff";

export type StaffState = { status: "loading" } | { status: "ready"; staff: Staff } | { status: "error"; failure: ApiFailure };

/** Who is signed in (role and department), so the page shows only what that account may act on. */
export function useStaffMe(): StaffState {
  const [state, setState] = useState<StaffState>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    fetchStaffMe(controller.signal).then(
      (staff) => setState({ status: "ready", staff }),
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ status: "error", failure: error instanceof ApiError ? error.failure : "failed" });
      },
    );
    return () => controller.abort();
  }, []);
  return state;
}
