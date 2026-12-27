"use client";

import { useState } from "react";
import { ApiError } from "@/shared/lib/api";
import { deleteRejected } from "../services/admin-service";

/** How the last deletion ended. "changed": the server deleted nothing. "unknown": no answer came back. */
export type DeleteResult = { code: "deleted"; count: number } | { code: "changed" | "refused" | "unknown" };

/** Deletes the rejected applicants. Whatever the answer, the status is read again, so the page never shows an old number. */
export function useDeleteRejected(reloadStatus: () => void) {
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<DeleteResult | null>(null);

  async function run(expected: number) {
    setDeleting(true);
    setResult(null);
    try {
      const { deleted } = await deleteRejected(expected);
      setResult({ code: "deleted", count: deleted });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setResult({ code: status === 409 ? "changed" : status >= 400 && status < 500 ? "refused" : "unknown" });
    } finally {
      setDeleting(false);
      reloadStatus();
    }
  }

  return { deleting, result, run };
}
