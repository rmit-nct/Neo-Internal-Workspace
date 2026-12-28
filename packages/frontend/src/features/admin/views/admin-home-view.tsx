"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RoleGate } from "@/shared/components/role-gate";
import type { Staff } from "@/shared/hooks/use-staff";
import { WORKSPACE_HOME } from "@/shared/lib/workspace-home";

function GoTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => router.replace(href), [router, href]);
  return null;
}

const EVERYONE: Staff["role"][] = ["admin", "manager", "member"];

/** /admin has no content of its own: the gate asks for the sign-in, and a signed-in person goes on to their page. */
export function AdminHomeView() {
  return (
    <RoleGate allow={EVERYONE} hint="">
      {({ role }) => <GoTo href={WORKSPACE_HOME[role]} />}
    </RoleGate>
  );
}
