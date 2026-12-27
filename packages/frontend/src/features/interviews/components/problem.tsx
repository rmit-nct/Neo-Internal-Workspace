import { useTranslations } from "next-intl";
import { WarningCircle } from "@phosphor-icons/react";
import type { Refusal } from "../models/problems";

/** Why something did not work, next to the button that was pressed. Always on the page, so it is announced. */
export function Problem({ refusal, children }: { refusal: Refusal | null; children?: React.ReactNode }) {
  const t = useTranslations("interviews.problems");
  return (
    <div role="alert">
      {(refusal || children) && (
        <p className="flex max-w-[70ch] items-start gap-1.5 text-destructive">
          <WarningCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
          <span>
            {refusal && t(refusal)} {children}
          </span>
        </p>
      )}
    </div>
  );
}
