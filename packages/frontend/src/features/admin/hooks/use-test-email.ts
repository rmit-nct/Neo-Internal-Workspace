"use client";

import { useState } from "react";
import { ApiError } from "@/shared/lib/api";
import type { TemplateKey } from "../models/emails";
import { sendTestEmail, type EmailDraft } from "../services/email-service";
import type { EmailForm } from "./use-email-form";

export type TestResult = { code: "sent"; to: string } | { code: "rateLimited" | "noService" | "signin" | "forbidden" | "failed" };

/** Sends what is on the screen to the person who is signed in. A mistake in the form is shown at its field. */
export function useTestEmail<T>(key: TemplateKey, form: EmailForm<T>, draft: EmailDraft) {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);

  async function send() {
    if (sending) return;
    setResult(null);
    if (!form.isRight()) return;
    setSending(true);
    try {
      const { sentTo } = await sendTestEmail(key, draft);
      setResult({ code: "sent", to: sentTo });
    } catch (reason) {
      const error = reason instanceof ApiError ? reason : new ApiError(0);
      if (error.status === 503) setResult({ code: "noService" });
      else if (!form.showRefusal(error)) setResult({ code: error.failure === "notFound" ? "failed" : error.failure });
    } finally {
      setSending(false);
    }
  }
  return { sending, result, send };
}
