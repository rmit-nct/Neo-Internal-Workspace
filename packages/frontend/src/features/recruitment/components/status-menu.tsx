"use client";

import { useTranslations } from "next-intl";
import { CaretDown, Check, X } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { statusGlyph } from "@/shared/lib/status";
import { StatusMark } from "@/shared/components/status-mark";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import type { Department } from "../sample-applicants";

// A pending status in the table is also the decision control (pattern: the status pickers of Linear and Notion,
// built on shadcn DropdownMenu). Approve acts at once with Undo in a toast; Reject opens the confirm dialog.
// Only rendered for someone who may decide for this department (Admin, or that department's manager).
// The menu is non-modal so the confirm dialog can take over focus cleanly when Reject is chosen.
// Clicks are stopped here: the row opens the detail panel on click, and React events bubble out of portals.
export function StatusMenu({
  applicantId,
  applicantName,
  department,
  className,
  onApprove,
  onReject,
}: {
  applicantId: string;
  applicantName: string;
  department: Department;
  className?: string;
  onApprove: () => void;
  onReject: () => void;
}) {
  const t = useTranslations("applicants.decision");
  const tStatus = useTranslations("status");
  const tDept = useTranslations("department");
  const name = tDept(department);

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        data-status-menu={`${applicantId}:${department}`}
        onClick={(event) => event.stopPropagation()}
        aria-label={t("menuLabel", { status: tStatus("pending"), department: name, name: applicantName })}
        className={cn(
          "group/status -mx-1.5 inline-flex items-center gap-1 rounded-control px-1.5 py-1 transition-colors duration-(--duration-fast) ease-standard hover:bg-card data-[state=open]:bg-card pointer-coarse:min-h-11",
          className,
        )}
      >
        <StatusMark status="pending" />
        <CaretDown
          aria-hidden
          className="size-3.5 text-muted-foreground transition-transform duration-(--duration-base) ease-standard group-data-[state=open]/status:rotate-180"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52" onClick={(event) => event.stopPropagation()}>
        <DropdownMenuLabel translate="no" className="text-muted-foreground">
          {applicantName}, {name}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onApprove}>
          <Check weight="bold" className={statusGlyph.default.approved} />
          {t("approveFor", { department: name })}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onReject}>
          <X weight="bold" />
          {t("rejectFor", { department: name })}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
