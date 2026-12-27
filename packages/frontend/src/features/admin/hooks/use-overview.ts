"use client";

import { departments } from "../models/department";
import { fetchOverview, fetchRounds, fetchSemester } from "../services/admin-service";
import { useLoad } from "./use-load";

// The counts, where each round stands, and the semester (only for its booking links). They are read together,
// because a warning that silently failed to load would look like "nothing is wrong".
async function loadAll(signal: AbortSignal) {
  const [overview, { rounds }, semester] = await Promise.all([fetchOverview(signal), fetchRounds(signal), fetchSemester(signal)]);
  // A department interviews once it approved someone in the CV round. Its pass email needs the booking link.
  const missingLinks = departments.filter((d) => overview.rounds.cv[d].approved > 0 && !semester.bookingLinks[d]);
  return { overview, rounds, missingLinks };
}

export function useOverview() {
  const { state, retry } = useLoad(loadAll);
  return { state, retry };
}
