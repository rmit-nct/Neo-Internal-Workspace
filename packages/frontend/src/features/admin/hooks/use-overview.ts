"use client";

import { fetchEmails } from "../services/email-service";
import { fetchOverview, fetchRounds, fetchSemester } from "../services/admin-service";
import { useLoad } from "@/shared/hooks/use-load";

// The counts, where each round stands, and the semester (only for its slot deadline). They are read together,
// because a warning that silently failed to load would look like "nothing is wrong". The signature is only a gentle
// reminder, so the page does not depend on it.
async function loadAll(signal: AbortSignal) {
  const [overview, { rounds }, semester, emails] = await Promise.all([
    fetchOverview(signal),
    fetchRounds(signal),
    fetchSemester(signal),
    fetchEmails(signal).catch(() => null),
  ]);
  const cv = rounds.find(({ round }) => round === "cv");
  const passed = rounds.find(({ round }) => round === "interview")?.total ?? 0;
  const deadlineOpen = semester.slotDeadlineAt !== null && new Date(semester.slotDeadlineAt) > new Date();
  return {
    overview,
    rounds,
    problems: {
      unconfirmedEmails: overview.unconfirmedEmails,
      // People passed, their email is still to be sent, and they would have no time to choose a slot.
      noDeadline: cv?.state !== "sent" && passed > 0 && !deadlineOpen,
      withoutSlots: cv?.withoutSlots ?? 0,
      slotShortage: cv?.slotShortage ?? 0,
      noAddress: cv?.reason === "appUrlMissing",
    },
    noOfficers: emails?.signature.officers.length === 0,
  };
}
export type OverviewProblems = Awaited<ReturnType<typeof loadAll>>["problems"];

export function useOverview() {
  const { state, retry } = useLoad(loadAll);
  return { state, retry };
}
