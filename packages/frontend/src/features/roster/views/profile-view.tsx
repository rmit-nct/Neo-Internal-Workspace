"use client";

import { useTranslations } from "next-intl";
import { IdentificationCard, WarningCircle } from "@phosphor-icons/react";
import { initials } from "@/shared/lib/format";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { AccountStatus } from "../components/account-status";
import { useProfile } from "../hooks/use-profile";

// A member's own roster entry, read-only: managers and Admin keep the roster.
export function ProfileView() {
  const t = useTranslations("roster.profile");
  const tRole = useTranslations("roster.role");
  const tTable = useTranslations("roster.table");
  const tDept = useTranslations("department");
  const { state, retry } = useProfile();

  if (state.status === "error" && state.failure === "signin") return <MemberSignIn />;
  const missing = state.status === "error" && state.failure === "notFound";
  const Icon = missing ? IdentificationCard : WarningCircle;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-12 md:px-8">
      <header className="surface-tile flex flex-col gap-2 rounded-box border p-5 md:p-8">
        <p className="text-sm font-medium text-muted-foreground">{t("semester")}</p>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
      </header>

      <div className="mt-4">
        {state.status === "loading" && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t("loading")}</span>
            <Skeleton aria-hidden className="h-64 rounded-box" />
          </div>
        )}

        {state.status === "error" && (
          <div role={missing ? "status" : "alert"} className="flex flex-col items-center gap-3 rounded-box border border-dashed px-4 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-accent text-link">
              <Icon className="size-7" weight="fill" aria-hidden />
            </span>
            <p className="text-lg font-semibold">{t(missing ? "missing.title" : "failed.title")}</p>
            <p className="max-w-[48ch] text-sm text-muted-foreground">{t(missing ? "missing.hint" : "failed.hint")}</p>
            {!missing && <Button variant="outline" onClick={retry}>{t("retry")}</Button>}
          </div>
        )}

        {state.status === "ready" && (
          <section className="glass-table flex flex-col gap-6 rounded-box border p-5 md:p-8">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar aria-hidden className="size-12">
                <AvatarFallback className="bg-muted text-md font-semibold text-foreground">{initials(state.profile.fullName)}</AvatarFallback>
              </Avatar>
              <h2 translate="no" className="min-w-0 text-xl font-bold break-words">{state.profile.fullName}</h2>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Item label={t("email")}><span translate="no" className="break-all">{state.profile.email}</span></Item>
              <Item label={tTable("department")}><span translate="no">{tDept(state.profile.dept)}</span></Item>
              <Item label={tTable("role")}>{tRole(state.profile.role)}</Item>
              <Item label={tTable("status")}><AccountStatus status={state.profile.status} /></Item>
            </dl>
            <p className="text-sm text-muted-foreground">{t("wrong")}</p>
          </section>
        )}
      </div>
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}
