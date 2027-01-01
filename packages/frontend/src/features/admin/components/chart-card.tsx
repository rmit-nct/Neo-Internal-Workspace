import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

/** One chart with its title. Charts sit on the solid card colour, where every chart colour can be told apart. */
export function ChartCard({ id, title, hint, className, children }: { id: string; title: string; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col gap-4 rounded-box border bg-card p-4 sm:p-5", className)}>
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {hint && <p className="max-w-[70ch] text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
