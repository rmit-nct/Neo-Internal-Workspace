import type { ReactNode } from "react";
import type { Icon } from "@phosphor-icons/react";

// The empty and error state of a page: an icon, what happened, and at most one action.
export function PageMessage({ Icon, title, hint, alert = false, children }: { Icon: Icon; title: string; hint?: string; alert?: boolean; children?: ReactNode }) {
  return (
    <div role={alert ? "alert" : "status"} className="flex flex-col items-center gap-3 rounded-box border border-dashed px-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent text-link">
        <Icon className="size-7" weight="fill" aria-hidden />
      </span>
      <p className="text-lg font-semibold">{title}</p>
      {hint && <p className="max-w-[48ch] text-sm text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}
