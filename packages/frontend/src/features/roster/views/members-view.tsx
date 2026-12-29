"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LockKey, Tray, UploadSimple, UserPlus, WarningCircle } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { initials } from "@/shared/lib/format";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { useStaff, type Staff } from "@/shared/hooks/use-staff";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { AccountStatus } from "../components/account-status";
import { AddMemberSheet } from "../components/add-member-sheet";
import { ImportSheet } from "../components/import-sheet";
import { MemberMenu } from "../components/member-menu";
import { RemoveDialog } from "../components/remove-dialog";
import { useMembers } from "../hooks/use-members";
import { removeMember, setMemberActive } from "../services/roster-service";
import type { Member } from "../models/member";

// Same soft card rows as the applicants table: one see-through surface per row, rounded at both ends.
const cell = "border-y glass-row py-3 first:rounded-l-box first:border-l first:pl-4 last:rounded-r-box last:border-r last:pr-4";

// The same rule as the server (packages/api/roster.mjs): Admin may change anyone but themselves, a manager only
// ordinary members. `staff.name` is the signed-in account's email.
function mayChange(staff: Staff | null, member: Member) {
  if (!staff || staff.name === member.email) return false;
  return staff.role === "admin" || (staff.role === "manager" && member.role === "member");
}

// The semester roster. Managers get their own department and Admin gets everyone: the server decides.
export function MembersView() {
  const t = useTranslations("roster");
  const { state, reload } = useMembers();
  const [importing, setImporting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const lastRemoving = useRef<string | null>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const me = useStaff();
  const staff = me.status === "ready" ? me.staff : null;

  // Switching an account can be undone, so it acts at once and the toast offers Undo.
  async function setActive(member: Member, active: boolean, undo = true) {
    try {
      await setMemberActive(member.id, active);
      toast.success(
        t(active ? "actions.activated" : "actions.deactivated", { name: member.fullName }),
        undo ? { action: { label: t("actions.undo"), onClick: () => void setActive(member, !active, false) } } : undefined,
      );
    } catch {
      toast.error(t("actions.failed", { name: member.fullName }));
    }
    reload(); // also after a failure: someone else may have changed the roster
  }

  async function remove(member: Member) {
    setRemoving(null);
    try {
      await removeMember(member.id);
      toast.success(t("remove.done", { name: member.fullName }));
    } catch (error) {
      // 409: a project cannot lose its lead.
      const leads = error instanceof ApiError && error.status === 409;
      toast.error(t(leads ? "actions.leads" : "actions.failed", { name: member.fullName }));
    }
    reload();
  }

  // Back to the row's menu button. Table and cards both render one and CSS hides one of them.
  function focusRow(event: Event) {
    event.preventDefault();
    const buttons = document.querySelectorAll<HTMLElement>(`[data-member-menu="${lastRemoving.current}"]`);
    (Array.from(buttons).find((button) => button.offsetParent !== null) ?? addButton.current)?.focus();
  }

  const menu = (member: Member) =>
    mayChange(staff, member) ? (
      <MemberMenu
        member={member}
        onSetActive={(active) => void setActive(member, active)}
        onRemove={() => {
          lastRemoving.current = member.id;
          setRemoving(member);
        }}
      />
    ) : null;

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
          {state.status === "ready" && staff && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button ref={addButton} size="lg" variant="outline" className="bg-transparent" onClick={() => setAdding(true)}>
                <UserPlus aria-hidden />
                {t("add.open")}
              </Button>
              {/* The primary colour is the tile's own navy, so on the tile the button takes the light pair, like the tabs do. */}
              <Button ref={importButton} size="lg" className="bg-foreground text-background hover:bg-foreground/90" onClick={() => setImporting(true)}>
                <UploadSimple aria-hidden />
                {t("import.open")}
              </Button>
            </div>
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
              <MemberTable members={state.members} menu={menu} />
              <MemberCards members={state.members} menu={menu} />
            </div>
          ))}
      </div>

      <ImportSheet open={importing} onOpenChange={setImporting} onImported={reload} returnFocus={importButton} />
      {staff && (
        <AddMemberSheet
          open={adding}
          onOpenChange={setAdding}
          onAdded={reload}
          ownDepartment={staff.role === "admin" ? null : staff.dept}
          returnFocus={addButton}
        />
      )}
      <RemoveDialog member={removing} onCancel={() => setRemoving(null)} onConfirm={(member) => void remove(member)} onCloseAutoFocus={focusRow} />
    </div>
  );
}

type ListProps = { members: Member[]; menu: (member: Member) => ReactNode };

function MemberTable({ members, menu }: ListProps) {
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
            <TableHead><span className="sr-only">{t("table.actions")}</span></TableHead>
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
              <TableCell className={`${cell} w-0 text-right`}>{menu(member)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// Phones: one card per member, so nothing scrolls sideways.
function MemberCards({ members, menu }: ListProps) {
  const t = useTranslations("roster");
  const tDept = useTranslations("department");
  return (
    <ul className="flex flex-col gap-1.5 md:hidden">
      {members.map((member) => (
        <li key={member.id} className="glass-row flex flex-col gap-2 rounded-box border p-3">
          <div className="flex items-start justify-between gap-2">
            <Person member={member} />
            {menu(member)}
          </div>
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
