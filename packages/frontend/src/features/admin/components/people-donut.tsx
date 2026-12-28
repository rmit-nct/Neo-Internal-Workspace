"use client";

import { useLocale, useTranslations } from "next-intl";
import { Pie, PieChart } from "recharts";
import { ChartContainer } from "@/shared/ui/chart";
import type { Overview } from "../models/overview";
import { ChartCard } from "./chart-card";

// The meaning of a colour is the same as everywhere: yellow waits, teal is approved, coral is rejected.
const colours = { cv: "var(--chart-3)", interview: "var(--chart-1)", accepted: "var(--chart-2)", rejected: "var(--chart-5)" };

/** Every person once, by where their application is now. The list beside it has the same numbers. */
export function PeopleDonut({ overview, waitingCv, className }: { overview: Overview; waitingCv: number; className?: string }) {
  const t = useTranslations("admin.overview.people");
  const percent = new Intl.NumberFormat(useLocale() === "vi" ? "vi-VN" : "en-GB", { style: "percent" });
  const { accepted, rejected, inProgress } = overview.outcomes;
  const counts = { cv: waitingCv, interview: Math.max(0, inProgress - waitingCv), accepted, rejected };
  const parts = (Object.keys(colours) as (keyof typeof colours)[]).map((key) => ({ key, count: counts[key], fill: colours[key] }));

  return (
    <ChartCard id="people" title={t("title")} className={className}>
      <div className="flex flex-1 flex-wrap items-center justify-center gap-x-6 gap-y-4">
        <div aria-hidden className="relative size-44 shrink-0">
          <ChartContainer config={{}} className="aspect-square size-full">
            <PieChart accessibilityLayer={false}>
              <Pie data={parts.filter(({ count }) => count > 0)} dataKey="count" nameKey="key" innerRadius="68%" outerRadius="100%"
                startAngle={90} endAngle={-270} stroke="var(--card)" strokeWidth={3} isAnimationActive={false} />
            </PieChart>
          </ChartContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular text-3xl leading-tight font-bold">{overview.applications}</span>
            <span className="text-sm text-muted-foreground">{t("total", { count: overview.applications })}</span>
          </div>
        </div>
        <ul className="flex min-w-52 flex-1 flex-col gap-2.5">
          {parts.map(({ key, count, fill }) => (
            <li key={key} className="grid grid-cols-[auto_minmax(0,1fr)_auto_3rem] items-center gap-x-2.5">
              <span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: fill }} />
              <span>{t(key)}</span>
              <span className="tabular font-semibold">{count}</span>
              <span className="tabular text-right text-sm text-muted-foreground">{percent.format(count / overview.applications)}</span>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  );
}
