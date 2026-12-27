"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { useDeleteRejected } from "../hooks/use-delete-rejected";
import type { LoadState } from "@/shared/hooks/use-load";
import type { Retention } from "../models/retention";
import { DeleteDialog } from "./delete-dialog";
import { SectionFrame } from "./settings-section";

// Deleting the data of rejected applicants. Until the round is closed there is no button, only the reasons.
// The server checks everything again, and deletes nothing when the number is not the one shown here.
export function RetentionSection({
  state,
  onReload,
  onRetry,
}: {
  state: LoadState<Retention>;
  onReload: () => void;
  onRetry: () => void;
}) {
  const t = useTranslations("admin.retention");
  const { deleting, result, run } = useDeleteRejected(onReload);
  const [asking, setAsking] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const resultText = useRef<HTMLParagraphElement>(null);
  // The number Admin saw when the dialog opened. It must not change while the dialog is open.
  const [count, setCount] = useState(0);

  const data = state.status === "ready" ? state.data : null;

  return (
    <SectionFrame name="retention">
      <div className="flex flex-col items-start gap-4">
        {state.status === "loading" && (
          <div role="status" aria-busy="true" className="w-full">
            <span className="sr-only">{t("loading")}</span>
            <Skeleton aria-hidden className="h-16" />
          </div>
        )}

        {state.status === "error" && (
          <>
            <p role="alert">{t("loadFailed")}</p>
            <Button variant="outline" onClick={onRetry}>
              {t("retry")}
            </Button>
          </>
        )}

        {data && !data.closed && (
          <div className="flex flex-col gap-2">
            <p className="font-medium">{t("notClosed")}</p>
            <ul className="flex max-w-[70ch] list-disc flex-col gap-1 pl-5">
              {data.reasons.map((reason) => (
                <li key={reason}>{t(`reasons.${reason}`)}</li>
              ))}
            </ul>
          </div>
        )}

        {data?.closed && data.eligible === 0 && <p>{t("nobody")}</p>}

        {data?.closed && data.eligible > 0 && (
          <>
            <p>{t("ready", { count: data.eligible })}</p>
            <Button
              ref={button}
              variant="destructive"
              onClick={() => {
                setCount(data.eligible);
                setAsking(true);
              }}
            >
              {t("button", { count: data.eligible })}
            </Button>
          </>
        )}

        <div aria-live="polite" className={cn(!result && "-mt-4")}>
          {result && (
            <p
              ref={resultText}
              tabIndex={-1}
              className={cn("flex max-w-[70ch] items-start gap-1.5", result.code === "deleted" ? "text-status-approved-fg" : "text-destructive")}
            >
              {result.code === "deleted" ? (
                <CheckCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
              ) : (
                <WarningCircle className="mt-0.5 size-4 shrink-0" weight="fill" aria-hidden />
              )}
              <span>{result.code === "deleted" ? t("deleted", { count: result.count }) : t(result.code)}</span>
            </p>
          )}
        </div>
      </div>

      <DeleteDialog
        count={count}
        open={asking}
        deleting={deleting}
        onCancel={() => setAsking(false)}
        onConfirm={() => void run(count).then(() => setAsking(false))}
        onCloseAutoFocus={(event) => {
          // After Cancel back to the button; after deleting to the sentence that says what happened.
          event.preventDefault();
          (resultText.current ?? button.current)?.focus();
        }}
      />
    </SectionFrame>
  );
}
