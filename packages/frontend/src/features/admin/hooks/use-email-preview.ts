"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/shared/lib/api";
import type { EmailPreview, TemplateKey } from "../models/emails";
import { previewEmail, type EmailDraft } from "../services/email-service";

const AFTER_TYPING = 1500;
// Previews count in the 200 requests an account has in 15 minutes for all staff pages. One every 8 seconds is at
// most 113, so someone who types for a long time never locks themselves out of the other pages.
const BETWEEN = 8000;
let lastRequest = 0; // shared by every form of the page

/**
 * How the email will look, asked again by itself a moment after the last change. `draft` is null while something in
 * it is wrong: the server would refuse it, so the last good preview stays. `version` is a text that changes with
 * anything else the email depends on.
 */
export function useEmailPreview(key: TemplateKey, draft: EmailDraft | null, version: string, active: boolean) {
  const [shown, setShown] = useState<{ wanted: string; preview: EmailPreview } | null>(null);
  const [failed, setFailed] = useState<{ wanted: string; busy: boolean } | null>(null);
  const wanted = draft && JSON.stringify([key, draft, version]);
  const upToDate = shown !== null && shown.wanted === wanted;
  const hasFailed = failed !== null && failed.wanted === wanted;
  const isFirst = shown === null;

  useEffect(() => {
    if (!active || !wanted || upToDate || hasFailed) return;
    const controller = new AbortController();
    const wait = isFirst ? 0 : Math.max(AFTER_TYPING, lastRequest + BETWEEN - Date.now());
    const timer = setTimeout(() => {
      lastRequest = Date.now();
      previewEmail(key, JSON.parse(wanted)[1], controller.signal).then(
        (preview) => setShown({ wanted, preview }),
        (error: unknown) => {
          if (!controller.signal.aborted) setFailed({ wanted, busy: error instanceof ApiError && error.failure === "rateLimited" });
        },
      );
    }, wait);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, key, wanted, upToDate, hasFailed, isFirst]);

  const state = !wanted ? "paused" : hasFailed ? (failed.busy ? "busy" : "failed") : upToDate ? "ready" : "updating";
  return { preview: shown?.preview ?? null, state, retry: () => setFailed(null) } as const;
}
