// The accepted applicants Membership turns into members (contract "Khang to Harry and Minh" in
// docs/ARCHITECTURE.md): publish the final outcome with the application and target semester IDs.
//
// An application is handed off only when its interview outcome is "accepted" AND the interview result
// email was sent, so an applicant is never provisioned before being told.

import { loadStandings } from "./release.mjs";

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

export function handoffRoutes(api, { sql, reject, depts }) {
  // Admin only: this lists names and emails of people who have not been provisioned yet.
  api.get("/staff/handoff/accepted", async (req, res) => {
    if (req.staff.role !== "admin") reject("Admin access required.", 403);
    const [semester] = await sql("SELECT id FROM niw_private.semester WHERE is_current");
    if (!semester) return res.json({ semesterId: null, accepted: [] });
    res.json({ semesterId: semester.id, accepted: await acceptedForHandoff(sql, depts, semester.id) });
  });
}
