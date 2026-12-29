"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/shared/lib/utils";
import { toneOnTile, toneTextOnTile, type StatusKey } from "@/shared/lib/status";
import { departments, type Department } from "../models/applicant";
import type { DecisionCounts } from "../applicant-status";

const order: StatusKey[] = ["pending", "approved", "rejected"];

// Where the CV round stands in each department, for the page band (a navy tile). Pattern: 21st.dev
// "Partition Bar" (8starlabs), rebuilt on our tokens: one bar split in proportion, with the counts written
// underneath in the same colours, so the colour is never the only signal. The bar itself is decorative.
// Segments move with transform only: each spans the bar, is shifted to its start and scaled to its share.
// `only` limits the bars to the departments the signed-in account may see (a manager sees their own).
export function DepartmentSplit({ counts, only }: { counts: Record<Department, DecisionCounts>; only?: Department[] }) {
  const t = useTranslations("applicants.split");
  const tDept = useTranslations("department");

  return (
    <ul aria-label={t("label")} className="flex flex-col gap-4">
      {(only ?? departments).map((department, index) => {
        const c = counts[department];
        let start = 0;
        return (
          <li key={department} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span translate="no" className="font-semibold">{tDept(department)}</span>
              <span className="tabular text-sm text-muted-foreground">{t("total", { count: c.total })}</span>
            </div>
            <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="animate-grow relative size-full origin-left" style={{ "--i": index } as React.CSSProperties}>
                {c.total > 0 &&
                  order.map((status) => {
                    const share = c[status] / c.total;
                    const offset = start;
                    start += share;
                    return (
                      <span
                        key={status}
                        className={cn(
                          "absolute inset-0 origin-left transition-transform duration-(--duration-enter) ease-standard",
                          toneOnTile[status],
                        )}
                        style={{ transform: `translateX(${offset * 100}%) scaleX(${share})` }}
                      />
                    );
                  })}
              </div>
            </div>
            <p className="flex flex-wrap gap-x-3 text-sm">
              {order.map((status) =>
                c[status] > 0 ? (
                  <span key={status} className={cn("tabular font-medium", toneTextOnTile[status])}>
                    {t(status, { count: c[status] })}
                  </span>
                ) : null,
              )}
              {c.total === 0 && <span className="text-muted-foreground">{t("none")}</span>}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
