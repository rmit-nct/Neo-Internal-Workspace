import { z } from "zod";
import type { Department } from "./applicant";

// GET /api/phase1/staff/me: who is signed in. The role and department decide what the screens show;
// the server still enforces them on every call.
export const staffSchema = z.object({
  name: z.string(),
  role: z.enum(["admin", "manager", "member"]),
  dept: z.enum(["tech", "hr", "marcom"]).nullable(),
});

export type Staff = z.output<typeof staffSchema>;

/** The one department a manager is limited to, or null for Admin. */
export function scopeOf(staff: Staff): Department | null {
  return staff.role === "manager" ? staff.dept : null;
}
