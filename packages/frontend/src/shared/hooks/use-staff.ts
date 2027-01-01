"use client";

import { useLayoutEffect, useState } from "react";
import { z } from "zod";
import { ApiError, apiGet, type ApiFailure } from "@/shared/lib/api";

// GET /api/phase1/staff/me: who is signed in. The role and department decide what the screens show;
// the server still enforces them on every call.
const staffSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  role: z.enum(["admin", "manager", "member"]),
  dept: z.enum(["tech", "hr", "marcom"]).nullable(),
});

export type Staff = z.output<typeof staffSchema>;
export type StaffState = { status: "loading" } | { status: "ready"; staff: Staff } | { status: "error"; failure: ApiFailure };

// One request per page load: the navigation bar and the page share the answer (/staff is rate limited).
// A failed request is forgotten, so the next mount asks again.
let pending: Promise<Staff> | null = null;
let known: Staff | null = null; // the answer, once it is here
function loadStaff(): Promise<Staff> {
  pending ??= apiGet("/staff/me", staffSchema).then(
    (staff) => (known = staff),
    (error: unknown) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

export function useStaff(): StaffState {
  const [state, setState] = useState<StaffState>({ status: "loading" });
  // A layout effect runs before the browser paints, so going to another page does not flash "loading" once the
  // answer is known (the links that only Admin sees would disappear for a moment).
  useLayoutEffect(() => {
    if (known) {
      setState({ status: "ready", staff: known });
      return;
    }
    let live = true;
    loadStaff().then(
      (staff) => live && setState({ status: "ready", staff }),
      (error: unknown) => live && setState({ status: "error", failure: error instanceof ApiError ? error.failure : "failed" }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}
