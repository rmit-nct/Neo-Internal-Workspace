"use client";

import { useLocale, useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { formatDate } from "@/shared/lib/format";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/shared/ui/chart";
import { applicationsOverTime } from "../models/applications-over-time";
import type { Overview } from "../models/overview";
import { ChartCard } from "./chart-card";

/** When people applied. The sentence under the title says the main point, and screen readers get the days as a list. */
export function ApplicationsChart({ overview, className }: { overview: Overview; className?: string }) {
  const t = useTranslations("admin.overview.overTime");
  const locale = useLocale();
  const { unit, entries } = applicationsOverTime(overview);
  const busiest = entries.reduce((best, entry) => (entry.count > best.count ? entry : best));
  const short = (day: string) => (locale === "vi" ? formatDate(day, locale).slice(0, 5) : formatDate(day, locale).slice(0, -5));

  return (
    <ChartCard
      id="over-time"
      title={t(unit === "day" ? "perDay" : "perWeek")}
      hint={t(unit === "day" ? "busiestDay" : "busiestWeek", { date: formatDate(busiest.day, locale), count: busiest.count })}
      className={className}
    >
      <ChartContainer aria-hidden config={{ count: { label: t("applications"), color: "var(--chart-2)" } }} className="aspect-auto h-56 w-full">
        <BarChart data={entries} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickFormatter={short} tick={{ fill: "var(--muted-foreground)", fontSize: 13 }} tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 13 }} tickLine={false} axisLine={false} width={28} />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent labelFormatter={(day) => formatDate(String(day), locale)} />} />
          <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">
        {entries.filter(({ count }) => count > 0).map(({ day, count }) => (
          <li key={day}>{`${formatDate(day, locale)}: ${count}`}</li>
        ))}
      </ul>
    </ChartCard>
  );
}
