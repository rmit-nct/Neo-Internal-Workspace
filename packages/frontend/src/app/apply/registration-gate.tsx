"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { z } from "zod";
import { ApiError, apiGet } from "@/shared/lib/api";
import { formatDate, toVietnamDay } from "@/shared/lib/format";
import styles from "./form.module.css";

const semesterSchema = z.object({
  starts: z.string().nullable(),
  ends: z.string().nullable(),
  opened: z.boolean(),
  accepting: z.boolean(),
});
type State = "checking" | "failed" | "busy" | z.output<typeof semesterSchema>;

/**
 * Shows the form only while registration is open. It asks once, when the page opens: if registration closes while
 * someone is typing, the form stays with everything in it, and the server's answer to "Submit" says why.
 */
export function RegistrationGate({ children }: { children: React.ReactNode }) {
  const t = useTranslations("apply");
  const locale = useLocale();
  const [state, setState] = useState<State>("checking");

  const check = useCallback((signal?: AbortSignal) => {
    apiGet("/semester", semesterSchema, signal).then(setState, (error: unknown) => {
      if (!signal?.aborted) setState(error instanceof ApiError && error.failure === "rateLimited" ? "busy" : "failed");
    });
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    check(controller.signal);
    return () => controller.abort();
  }, [check]);

  if (state === "checking")
    return (
      <main className={styles.wrap} aria-busy="true">
        <p role="status">{t("checking")}</p>
      </main>
    );
  if (state === "failed" || state === "busy")
    return (
      <Notice title={t("failedTitle")}>
        <p>{t(state)}</p>
        <button
          type="button"
          onClick={() => {
            setState("checking");
            check();
          }}
        >
          {t("retry")}
        </button>
      </Notice>
    );
  if (state.accepting) return children;

  const { starts, ends, opened } = state;
  const today = toVietnamDay(new Date().toISOString());
  // "Not open yet" only when it opens by itself on that day. A semester that is switched off is closed.
  if (opened && starts && ends && today < starts)
    return (
      <Notice title={t("upcomingTitle")}>
        <p>{t("upcoming", { starts: formatDate(starts, locale), ends: formatDate(ends, locale) })}</p>
      </Notice>
    );
  return (
    <Notice title={t("closedTitle")}>
      <p>
        {t("closed")} {ends && today > ends && t("ended", { ends: formatDate(ends, locale) })}
      </p>
    </Notice>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTranslations("apply");
  return (
    <main className={styles.wrap}>
      <small className="uppercase">NEO Culture Tech · {t("label")}</small>
      <h1>{title}</h1>
      {children}
    </main>
  );
}
