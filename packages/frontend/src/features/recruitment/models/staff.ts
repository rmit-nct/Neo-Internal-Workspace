import type { Staff } from "@/shared/hooks/use-staff";
import type { Department } from "./applicant";

/** The one department a manager is limited to, or null for Admin. */
export function scopeOf(staff: Staff): Department | null {
  return staff.role === "manager" ? staff.dept : null;
}
