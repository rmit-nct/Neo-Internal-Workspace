"use client";

import { useTranslations } from "next-intl";
import { CalendarPlus, DownloadSimple, GoogleLogo } from "@phosphor-icons/react";
import { Button } from "@/shared/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { calendarFile, googleCalendarUrl, isTimed } from "../models/calendar";
import type { Workshop } from "../models/workshop";

export function CalendarMenu({ workshop }: { workshop: Workshop }) {
  const t = useTranslations("workshops.calendar");
  if (!isTimed(workshop)) return null;

  function download() {
    if (!isTimed(workshop)) return;
    const url = URL.createObjectURL(new Blob([calendarFile(workshop)], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "nct-workshop.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" aria-label={t("openNamed", { title: workshop.title })}>
          <CalendarPlus aria-hidden />
          {t("open")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        <DropdownMenuItem asChild>
          <a href={googleCalendarUrl(workshop)} target="_blank" rel="noreferrer">
            <GoogleLogo aria-hidden />
            {t("google")}
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={download}>
          <DownloadSimple aria-hidden />
          {t("file")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
