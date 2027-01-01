"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CaretDown } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { templateKeys } from "../models/emails";

export const emailNames = [...templateKeys, "signature"] as const;
export type EmailName = (typeof emailNames)[number];
const address = (name: EmailName) => `/admin/emails?email=${name}`;

type Props = { active: EmailName; unsaved: string[] };

/** Chooses what to edit: a list from 1024px up, and one select field below that. It also says what is not saved yet. */
export function EmailList(props: Props) {
  return (
    <>
      <ListOfLinks {...props} />
      <SelectField {...props} />
    </>
  );
}

function ListOfLinks({ active, unsaved }: Props) {
  const t = useTranslations("admin.emails");
  return (
    <nav aria-label={t("list")} className="sticky top-24 hidden self-start lg:block">
      <ul className="flex flex-col gap-1">
        {emailNames.map((name) => (
          <li key={name} className={cn(name === "signature" && "mt-2 border-t pt-3")}>
            <Link
              href={address(name)}
              replace
              scroll={false}
              aria-current={name === active ? "page" : undefined}
              className={cn(
                "flex min-h-10 flex-col justify-center rounded-control px-3 py-1.5 font-medium transition-colors duration-(--duration-fast) ease-standard",
                name === active ? "bg-primary text-primary-foreground" : "hover:bg-accent",
              )}
            >
              {t(`names.${name}`)}
              {unsaved.includes(name) && <span className="text-sm font-normal">{t("notSaved")}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SelectField({ active, unsaved }: Props) {
  const t = useTranslations("admin.emails");
  const router = useRouter();
  return (
    <div className="flex flex-col gap-1.5 lg:hidden">
      <label htmlFor="email-to-edit" className="font-medium">
        {t("list")}
      </label>
      <div className="relative">
        <select
          id="email-to-edit"
          value={active}
          onChange={(event) => router.replace(address(event.target.value as EmailName), { scroll: false })}
          className="h-11 w-full appearance-none rounded-control border border-input bg-card pr-10 pl-3 text-md font-medium text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {emailNames.map((name) => (
            <option key={name} value={name} className="bg-card text-foreground">
              {t(`names.${name}`)}
              {unsaved.includes(name) && ` (${t("notSaved")})`}
            </option>
          ))}
        </select>
        <CaretDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
      </div>
    </div>
  );
}
