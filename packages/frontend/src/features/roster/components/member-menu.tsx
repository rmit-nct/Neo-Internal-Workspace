"use client";

import { useTranslations } from "next-intl";
import { DotsThreeVertical, Power, UserMinus } from "@phosphor-icons/react";
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import type { Member } from "../models/member";

// What a manager or Admin can do with one member. Only rendered where the server would allow it. Someone whose
// account does not exist yet cannot be switched on, so that item is disabled and says why.
// Non-modal, so the confirm dialog can take over focus when Remove is chosen.
export function MemberMenu({
  member,
  onSetActive,
  onRemove,
}: {
  member: Member;
  onSetActive: (active: boolean) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("roster.actions");
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          data-member-menu={member.id}
          title={t("menu", { name: member.fullName })}
          aria-label={t("menu", { name: member.fullName })}
        >
          <DotsThreeVertical className="size-5" weight="bold" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuLabel translate="no" className="text-muted-foreground">{member.fullName}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {member.status === "pending" ? (
          <DropdownMenuItem disabled className="text-muted-foreground data-[disabled]:opacity-100">
            <Power aria-hidden />
            <span className="flex flex-col">
              {t("activate")}
              <span className="text-sm">{t("notReady")}</span>
            </span>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => onSetActive(member.status === "inactive")}>
            <Power aria-hidden />
            {t(member.status === "inactive" ? "activate" : "deactivate")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onSelect={onRemove}>
          <UserMinus aria-hidden />
          {t("remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
