"use client";

import { useTranslations } from "next-intl";
import { RoleGate } from "@/shared/components/role-gate";

/** Shows a page to Admin only. */
export function AdminOnly({ children }: { children: React.ReactNode }) {
  const t = useTranslations("admin");
  return (
    <RoleGate allow={["admin"]} hint={t("denied.hint")}>
      {() => children}
    </RoleGate>
  );
}
