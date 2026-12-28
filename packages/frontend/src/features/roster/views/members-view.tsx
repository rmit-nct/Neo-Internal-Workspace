"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle, HourglassMedium, LockKey, MinusCircle, Tray, UploadSimple, WarningCircle } from "@phosphor-icons/react";
import type { ApiFailure } from "@/shared/lib/api";
import { initials } from "@/shared/lib/format";
import { statusGlyph, statusWord } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { ImportSheet } from "../components/import-sheet";
import { useMembers } from "../hooks/use-members";
import type { Member, MemberStatus } from "../models/member";

// Same soft card rows as the applicants table: one see-through surface per row, rounded at both ends.
const cell = "border-y glass-row py-3 first:rounded-l-box first:border-l first:pl-4 last:rounded-r-box last:border-r last:pr-4";

// The semester roster. Managers get their own department and Admin gets everyone: the server decides.
export function MembersView() {
  const t = useTranslations("roster");
  const { state, reload } = useMembers();
  const [importing, setImporting] = useState(false);
  const importButton = useRef<HTMLButtonElement>(null);

  if (state.status === "error" && state.failure === "signin") return <MemberSignIn />;

  return (
    <div className="pb-12">
      <header className="px-4 md:px-8">
        <div className="surface-tile flex flex-col gap-6 rounded-box border p-4 sm:p-5 md:flex-row md:items-end md:justify-between md:p-8">
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-sm font-medium text-muted-foreground">{t("semester")}</p>
            <h1 className="text-2xl font-bold">{t("title")}</h1>
            <p className="max-w-[52ch] text-md text-muted-foreground">{t("description")}</p>
            {state.status === "ready" && <p className="tabular text-sm font-medium">{t("count", { count: state.members.length })}</p>}
          </div>
          {state.status === "ready" && (
            // The primary colour is the tile's own navy, so on the tile the button takes the light pair, like the tabs do.
            <Button ref={importButton} size="lg" className="bg-foreground text-background hover:bg-foreground/90" onClick={() => setImporting(true)}>
              <UploadSimple aria-hidden />
              {t("import.open")}
            </Button>
          )}
        </div>
      </header>

      <div className="mt-4 px-4 md:px-8">
        {state.status === "loading" && (
          <div role="status" aria-busy="true" className="glass-table rounded-box border p-1.5 md:p-2">
            <span className="sr-only">{t("loading")}</span>
            <div aria-hidden className="flex flex-col gap-1.5">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-16 rounded-box" />
              ))}
            </div>
          </div>
        )}
        {state.status === "error" && <LoadError failure={state.failure} onRetry={reload} />}
        {state.status === "ready" &&
          (state.members.length === 0 ? (
            <div role="status" className="flex flex-col items-center gap-3 rounded-box border border-dashed px-4 py-16 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-accent text-link">
                <Tray className="size-7" weight="fill" aria-hidden />
              </span>
              <p className="text-lg font-semibold">{t("empty")}</p>
            </div>
          ) : (
            <div className="glass-table rounded-box border p-1.5 md:p-2">
              <MemberTable members={state.members} />
              <MemberCards members={state.members} />
            </div>
          ))}
      </div>

      <ImportSheet open={importing} onOpenChange={setImporting} onImported={reload} returnFocus={importButton} />
    </div>
  );
}

function MemberTable({ members }: { members: Member[] }) {
  const t = useTranslations("roster");
  const tDept = useTranslations("department");
  return (
    <div className="hidden md:block">
      <Table className="border-separate border-spacing-y-1.5">
        <TableCaption className="sr-only">{t("table.caption")}</TableCaption>
        <TableHeader>
          <TableRow className="border-0 hover:bg-transparent">
            <TableHead className="pl-4">{t("table.member")}</TableHead>
            <TableHead>{t("table.department")}</TableHead>
            <TableHead>{t("table.role")}</TableHead>
            <TableHead>{t("table.status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.id} className="border-0 hover:bg-transparent">
              <TableCell className={cell}>
                <Person member={member} />
              </TableCell>
              <TableCell className={cell} translate="no">{tDept(member.dept)}</TableCell>
              <TableCell className={cell}>{t(`role.${member.role}`)}</TableCell>
              <TableCell className={cell}>
                <AccountStatus status={member.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// Phones: one card per member, so nothing scrolls sideways.
function MemberCards({ members }: { members: Member[] }) {
  const t = useTranslations("roster");
  const tDept = useTranslations("department");
  return (
    <ul className="flex flex-col gap-1.5 md:hidden">
      {members.map((member) => (
        <li key={member.id} className="glass-row flex flex-col gap-2 rounded-box border p-3">
          <Person member={member} />
          <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              <span translate="no">{tDept(member.dept)}</span>, {t(`role.${member.role}`)}
            </span>
            <AccountStatus status={member.status} />
          </p>
        </li>
      ))}
    </ul>
  );
}

function Person({ member }: { member: Member }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar aria-hidden>
        <AvatarFallback className="bg-muted text-sm font-semibold text-foreground">{initials(member.fullName)}</AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-col">
        <span translate="no" className="font-semibold break-words whitespace-normal">{member.fullName}</span>
        <span translate="no" className="text-sm break-all text-muted-foreground">{member.email}</span>
      </span>
    </span>
  );
}

// An account state is not a decision, so it never uses the yellow "waiting" mark.
const statusIcon = { active: CheckCircle, pending: HourglassMedium, inactive: MinusCircle } as const;

function AccountStatus({ status }: { status: MemberStatus }) {
  const t = useTranslations("roster.status");
  const Icon = statusIcon[status];
  const tone = status === "active" ? "approved" : "neutral";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap", statusWord.default[tone])}>
      <Icon aria-hidden weight="fill" className={cn("size-4.5 shrink-0", statusGlyph.default[tone])} />
      {t(status)}
    </span>
  );
}

function LoadError({ failure, onRetry }: { failure: ApiFailure; onRetry: () => void }) {
  const t = useTranslations("roster");
  const kind = failure === "forbidden" || failure === "rateLimited" ? failure : "failed";
  const Icon = kind === "forbidden" ? LockKey : WarningCircle;
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-box border border-dashed px-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent text-link">
        <Icon className="size-7" weight="fill" aria-hidden />
      </span>
      <p className="text-lg font-semibold">{t(`error.${kind}.title`)}</p>
      <p className="max-w-[48ch] text-sm text-muted-foreground">{t(`error.${kind}.hint`)}</p>
      {kind !== "forbidden" && (
        <Button variant="outline" onClick={onRetry}>
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
