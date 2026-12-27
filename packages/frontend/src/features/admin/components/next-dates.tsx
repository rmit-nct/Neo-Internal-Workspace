"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import type { Overview } from "../models/overview";

/** The dates that are still to come, soonest first. The server sorts them and drops the past ones. */
export function NextDates({ dates }: { dates: Overview["nextDates"] }) {
  const t = useTranslations("admin.overview.dates");
  const locale = useLocale();
  return (
    <section aria-labelledby="next-dates" className="glass-row flex flex-col gap-4 rounded-box border p-4 sm:p-5">
      <h2 id="next-dates" className="text-lg font-semibold">
        {t("title")}
      </h2>
      {dates.length === 0 ? (
        <p>{t("none")}</p>
      ) : (
        <ol className="flex flex-col">
          {dates.map(({ key, date, at }) => (
            <li key={key} className="flex flex-wrap items-baseline justify-between gap-x-4 border-t py-2.5 first:border-t-0 first:pt-0 first:font-semibold">
              <span>{t(`names.${key}`)}</span>
              <time dateTime={at ?? date} className="tabular">
                {at ? formatDateTime(at, locale) : formatDate(date, locale)}
              </time>
            </li>
          ))}
        </ol>
      )}
      <p className="text-sm text-muted-foreground">
        {t("zone")}{" "}
        <Link href="/admin/settings" className="font-medium text-link underline underline-offset-4">
          {t("change")}
        </Link>
      </p>
    </section>
  );
}
