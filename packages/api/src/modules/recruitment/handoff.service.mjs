// The accepted applicants Membership turns into members (contract "Khang to Harry and Minh" in
// docs/ARCHITECTURE.md): publish the final outcome with the application and target semester ids.
//
// An application is handed off only when its interview outcome is "accepted" AND the interview result
// email was sent, so nobody gets an account before being told.

import { findCurrentSemester } from "../semesters/semesters.repository.mjs";
import { loadStandings } from "./standings.service.mjs";

/**
 * @returns {Promise<Array<{applicationId: string, semesterId: string, email: string, fullName: string, department: string}>>}
 */
export async function acceptedForHandoff(sql, depts, semesterId) {
  const standings = await loadStandings(sql, depts, semesterId);
  return standings
    .filter((p) => p.stand.result === "accepted" && p.sent.has("interview"))
    .map((p) => ({
      applicationId: p.id,
      semesterId,
      email: p.email,
      fullName: p.fullName,
      department: p.stand.acceptedDepartment,
    }));
}

export async function currentHandoff({ sql, depts }) {
  const semester = await findCurrentSemester(sql);
  if (!semester) return { semesterId: null, accepted: [] };
  return { semesterId: semester.id, accepted: await acceptedForHandoff(sql, depts, semester.id) };
}
