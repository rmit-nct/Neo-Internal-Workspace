"use client";

import { useTranslations } from "next-intl";
import { LockKey } from "@phosphor-icons/react";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { useStaff, type Staff } from "@/shared/hooks/use-staff";
import { Skeleton } from "@/shared/ui/skeleton";
import { LoadError } from "./load-error";
import { PageMessage } from "./page-message";

// Shows a page to some roles only. Everyone else gets "Access denied" at the same address, with `hint` to say who
// can open it. The children are not rendered until the role is known, so nothing of the page flashes and none of its
// data is requested. This is for convenience: the server refuses the data as well.
export function RoleGate({
  allow,
  hint,
  children,
}: {
  allow: Staff["role"][];
  hint: string;
  children: (staff: Staff) => React.ReactNode;
}) {
  const t = useTranslations("admin");
  const me = useStaff();

  if (me.status === "ready" && allow.includes(me.staff.role)) return children(me.staff);
  if (me.status === "error" && me.failure === "signin") return <MemberSignIn />;

  return (
    <div className="px-4 pb-12 md:px-8">
      {me.status === "loading" && (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t("checkingAccess")}</span>
          <Skeleton aria-hidden className="h-40 rounded-box" />
        </div>
      )}
      {me.status === "error" && me.failure !== "forbidden" && (
        <LoadError failure={me.failure} onRetry={() => window.location.reload()} />
      )}
      {(me.status === "ready" || (me.status === "error" && me.failure === "forbidden")) && (
        <PageMessage Icon={LockKey} heading="h1" role="alert" title={t("denied.title")} hint={hint} />
      )}
    </div>
  );
}
