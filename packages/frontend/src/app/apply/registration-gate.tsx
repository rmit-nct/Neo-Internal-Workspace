"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ApiError } from "@/shared/lib/api";
import { formatDate } from "@/shared/lib/format";
import { getRegistration, type Registration } from "@/shared/lib/registration";
import styles from "./form.module.css";

type State = "checking" | "failed" | "busy" | Registration;

/**
 * Shows the form only while registration is open. It asks once, when the page opens: if registration closes while
 * someone is typing, the form stays with everything in it, and the server's answer to "Submit" says why.
 */
export function RegistrationGate({ children }: { children: React.ReactNode }) {
  const t = useTranslations("apply");
  const locale = useLocale();
  const [state, setState] = useState<State>("checking");

  const check = useCallback((signal?: AbortSignal) => {
    getRegistration(signal).then(setState, (error: unknown) => {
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
  if (state.phase === "open") return children;
  if (state.phase === "upcoming")
    return (
      <Notice title={t("upcomingTitle")}>
        <p>{t("upcoming", { starts: formatDate(state.starts, locale), ends: formatDate(state.ends, locale) })}</p>
      </Notice>
    );
  return (
    <Notice title={t("closedTitle")}>
      <p>
        {t("closed")} {state.ended && t("ended", { ends: formatDate(state.ended, locale) })}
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
