"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiError } from "@/shared/lib/api";
import type { MyInterview } from "../models/my-interview";
import { chooseSlot, fetchMyInterview } from "../services/interview-service";

export type MyInterviewState =
  | { status: "loading" | "noToken" | "broken" | "busy" | "failed" }
  | { status: "ready"; interview: MyInterview };

/** What came of choosing a time. "closed": the deadline passed meanwhile, and the page now says so by itself. */
export type ChoiceResult = "saved" | "taken" | "closed" | "busy" | "failed";

const QUIET_MS = 15_000;

/**
 * One applicant's page. The key of the personal link is the part of the address after the #. It is read from there each
 * time, sent in a header, and never stored or logged: whoever has it can change this person's time.
 */
export function useMyInterview() {
  const token = useSyncExternalStore(onHashChange, readToken, () => null); // null: the server cannot know it
  const [state, setState] = useState<MyInterviewState>({ status: "loading" });
  const request = useRef<AbortController | null>(null);
  const askedAt = useRef(0);

  /** `quiet` keeps what is on the page when the answer does not come. */
  const load = useCallback((key: string, quiet: boolean): Promise<void> => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    askedAt.current = Date.now();
    return fetchMyInterview(key, controller.signal).then(
      (interview) => {
        if (!controller.signal.aborted) setState({ status: "ready", interview });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const status = statusOf(error);
        if (!quiet || status === "broken") setState({ status });
      },
    );
  }, []);

  useEffect(() => {
    if (token === null) return;
    if (!token) return setState({ status: "noToken" });
    if (!/^[\w.-]+$/.test(token)) return setState({ status: "broken" }); // a header cannot carry other characters
    setState({ status: "loading" });
    void load(token, false);
    const onReturn = () => {
      if (document.visibilityState === "visible" && Date.now() - askedAt.current > QUIET_MS) void load(token, true);
    };
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      request.current?.abort();
    };
  }, [token, load]);

  const retry = useCallback(() => {
    if (!token) return;
    setState({ status: "loading" });
    void load(token, false);
  }, [token, load]);

  const choose = useCallback(
    async (slotId: string): Promise<ChoiceResult> => {
      const key = token ?? "";
      request.current?.abort(); // an older answer must not replace the new one
      try {
        const interview = await chooseSlot(key, slotId);
        if (readToken() === key) setState({ status: "ready", interview });
        return "saved";
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          await load(key, true); // the fresh list, before the message about it
          return /taken|not free any more/.test(error.serverMessage) ? "taken" : "closed";
        }
        const status = statusOf(error);
        if (status === "broken") setState({ status });
        return status === "busy" ? "busy" : "failed";
      }
    },
    [token, load],
  );

  return { state, retry, choose };
}

const readToken = () => window.location.hash.slice(1);
function onHashChange(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

function statusOf(error: unknown): "broken" | "busy" | "failed" {
  if (!(error instanceof ApiError)) return "failed";
  return error.failure === "notFound" ? "broken" : error.failure === "rateLimited" ? "busy" : "failed";
}
