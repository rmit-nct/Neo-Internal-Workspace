"use client";

import { useStaff } from "@/shared/hooks/use-staff";

/** Only a Tech Manager creates and edits projects. The server checks this again on every call. */
export function useCanManage(): boolean {
  const me = useStaff();
  return me.status === "ready" && me.staff.role === "manager" && me.staff.dept === "tech";
}
