"use client";

import { useEffect, useState } from "react";
import { fetchCvLink } from "../services/recruitment-service";

export type CvPreviewUrl = { status: "loading" } | { status: "ready"; url: string } | { status: "error" };

/** An inline link for the preview, requested when the panel opens on a record. */
export function useCvPreviewUrl(id: string): CvPreviewUrl {
  const [state, setState] = useState<CvPreviewUrl>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    fetchCvLink(id, "inline", controller.signal).then(
      (url) => setState({ status: "ready", url }),
      () => !controller.signal.aborted && setState({ status: "error" }),
    );
    return () => controller.abort();
  }, [id]);
  return state;
}
