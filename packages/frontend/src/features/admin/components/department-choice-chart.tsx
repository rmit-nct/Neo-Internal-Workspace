"use client";

import { useTranslations } from "next-intl";
import { Bar, BarChart, LabelList, XAxis } from "recharts";
import { ChartContainer } from "@/shared/ui/chart";
import { departments } from "../models/department";
import type { RoundCount } from "../models/overview";
import { ChartCard } from "./chart-card";

/** How many people chose each department, as a first or a second choice. */
export function DepartmentChoiceChart({ counts, className }: { counts: RoundCount; className?: string }) {
  const t = useTranslations("admin.overview");
  const tDept = useTranslations("department");
  const data = departments.map((id) => ({ name: tDept(id), count: counts[id].pending + counts[id].approved + counts[id].rejected }));
  return (
    <ChartCard id="choices" title={t("choices")} hint={t("twoChoices")} className={className}>
      <ChartContainer aria-hidden config={{ count: { color: "var(--chart-1)" } }} className="aspect-auto h-48 w-full">
        <BarChart data={data} margin={{ top: 24, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 13 }} tickLine={false} axisLine={false} tickMargin={8} />
          <Bar dataKey="count" fill="var(--color-count)" radius={[6, 6, 0, 0]} maxBarSize={72} isAnimationActive={false}>
            <LabelList dataKey="count" position="top" className="fill-foreground text-base font-semibold" />
          </Bar>
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">
        {data.map(({ name, count }) => (
          <li key={name}>{`${name}: ${count}`}</li>
        ))}
      </ul>
    </ChartCard>
  );
}
