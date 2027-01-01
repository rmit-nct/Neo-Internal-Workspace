"use client";

import { useCallback, useRef, useState } from "react";
import { ApiError, type ApiFailure } from "@/shared/lib/api";
import { errorNamedIn, type EmailErrors } from "../models/email-errors";

/** The one message under a form: saved, or why not. */
export type FormMessage = { code: "saved" | "refused" | ApiFailure } | { code: "checkFields"; count: number };

/** The id of a field on the page. Fields are named as the server names them, such as "officers[0].email". */
export const emailFieldId = (form: string, field: string) => `${form}-${field.replace(/\W+/g, "-")}`;

/**
 * One form of the emails page: what is typed, what is wrong, and saving it. `T` is everything the form shows.
 * Saved and typed are compared as text, so it works for a text and for the rows of the signature.
 */
export function useEmailForm<T>(
  name: string,
  { saved, check, save }: { saved: T; check: (values: T) => EmailErrors; save: (values: T) => Promise<unknown> },
) {
  const [draft, setDraft] = useState<T | null>(null); // null: nothing typed since the last save
  const [left, setLeft] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const [refused, setRefused] = useState<EmailErrors>({});
  const [message, setMessage] = useState<FormMessage | null>(null);
  const [saving, setSaving] = useState(false);
  const newest = useRef<T | null>(null);

  const values = draft ?? saved;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved);
  const wrong = check(values);
  // An error appears once its field was left, or after pressing Save. Then it follows what is typed.
  const errors: EmailErrors = Object.fromEntries(
    Object.entries({ ...refused, ...wrong }).filter(([field]) => tried || field in refused || (dirty && left.includes(field))),
  );

  const change = (next: T) => {
    newest.current = next;
    setDraft(next);
    setRefused({});
    setMessage(null);
  };
  const leave = (field: string) => setLeft((current) => (current.includes(field) ? current : [...current, field]));

  const clear = useCallback(() => {
    newest.current = null;
    setDraft(null);
    setLeft([]);
    setTried(false);
    setRefused({});
    setMessage(null);
  }, []);

  function focusFirst(found: EmailErrors) {
    document.getElementById(emailFieldId(name, Object.keys(found)[0]))?.focus();
  }

  /** Shows every mistake and moves to the first one. Returns false when there is one. */
  function isRight(): boolean {
    setTried(true);
    setRefused({});
    const count = Object.keys(wrong).length;
    if (!count) return true;
    setMessage({ code: "checkFields", count });
    focusFirst(wrong);
    return false;
  }

  /** Puts the server's refusal at the field it names. Returns false when it names none. */
  function showRefusal(error: ApiError): boolean {
    const named = error.status === 400 ? errorNamedIn(error.serverMessage) : {};
    if (!Object.keys(named).length) return false;
    setRefused(named);
    setMessage({ code: "checkFields", count: 1 });
    focusFirst(named);
    return true;
  }

  async function submit() {
    if (saving || !isRight()) return;
    setSaving(true);
    setMessage(null);
    const sent = values;
    try {
      await save(sent);
      // Keep what was typed while the save was on its way.
      if (newest.current === sent) clear();
      setTried(false);
      setMessage({ code: "saved" });
    } catch (reason) {
      const error = reason instanceof ApiError ? reason : new ApiError(0);
      if (!showRefusal(error)) setMessage({ code: error.status === 400 ? "refused" : error.failure });
    } finally {
      setSaving(false);
    }
  }

  return { name, values, errors, message, saving, dirty, valid: !Object.keys(wrong).length, change, leave, discard: clear, submit, isRight, showRefusal };
}
export type EmailForm<T> = ReturnType<typeof useEmailForm<T>>;
