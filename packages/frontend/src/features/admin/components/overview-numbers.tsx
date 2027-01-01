import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import type { RoundName } from "../models/overview";

// The applicants page, already filtered to the people of one round who still wait (its own ?round= and ?view=).
const waitingPage: Record<RoundName, string> = {
  cv: "/admin/applicants?view=waiting",
  interview: "/admin/applicants?round=interview&view=waiting",
};

const tile = "flex min-w-0 flex-col justify-between gap-2 rounded-box border bg-card p-4";

/** The four numbers to read first. A number that asks for work is a link to that work, with a yellow edge. */
export function OverviewNumbers({ applications, waiting, accepted }: { applications: number; waiting: Record<RoundName, number>; accepted: number }) {
  const t = useTranslations("admin.overview.numbers");
  return (
    <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      <Plain label={t("applications")} value={applications} />
      {(["cv", "interview"] as const).map((round) =>
        waiting[round] === 0 ? (
          <Plain key={round} label={t(round)} value={0} />
        ) : (
          <li key={round} className="flex">
            <Link href={waitingPage[round]} className={cn(tile, "group w-full border-l-4 border-l-status-pending-bg hover:bg-muted")}>
              <span className="text-sm text-muted-foreground">{t(round)}</span>
              <span className="flex flex-wrap items-end justify-between gap-x-3">
                <Value>{waiting[round]}</Value>
                <span className="flex items-center gap-1 text-sm font-medium text-link group-hover:underline">
                  {t("show")}
                  <ArrowRight aria-hidden />
                </span>
              </span>
            </Link>
          </li>
        ),
      )}
      <Plain label={t("accepted")} value={accepted} />
    </ul>
  );
}

const Value = ({ children }: { children: number }) => <span className="tabular text-4xl leading-tight font-bold">{children}</span>;

function Plain({ label, value }: { label: string; value: number }) {
  return (
    <li className={tile}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <Value>{value}</Value>
    </li>
  );
}
