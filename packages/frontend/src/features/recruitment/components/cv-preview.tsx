"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { ArrowSquareOut, DownloadSimple, FilePdf } from "@phosphor-icons/react";
import { formatFileSize } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import type { Applicant } from "../models/applicant";

// In-page preview of the CV's first page, plus Download and Open (FR-32).
// The sample file is public; the real one will come from private storage through a short-lived link.
const PdfFirstPage = dynamic(() => import("./pdf-first-page"), {
  ssr: false,
  loading: () => <Skeleton className="aspect-[1/1.414] w-full rounded-none" />,
});

// `url` is the inline link for the preview. Open and Download ask for a fresh link when pressed (a link lives about
// a minute), so the page does not hold old ones.
export function CvPreview({
  applicant,
  url,
  onOpen,
  onDownload,
}: {
  applicant: Applicant;
  url: string;
  onOpen: () => void;
  onDownload: () => void;
}) {
  const t = useTranslations("applicants.cv");
  const locale = useLocale();
  const [pageCount, setPageCount] = useState<number>();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <FilePdf className="size-5 shrink-0 text-destructive" aria-hidden />
          <span className="truncate font-medium">{applicant.cv.fileName}</span>
          <span className="shrink-0 text-muted-foreground">
            {applicant.cv.sizeBytes !== null ? formatFileSize(applicant.cv.sizeBytes, locale) : ""}
            {pageCount ? `, ${t("pages", { count: pageCount })}` : ""}
          </span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onOpen}>
            <ArrowSquareOut className="size-4" aria-hidden />
            {t("open")}
          </Button>
          <Button variant="outline" size="sm" onClick={onDownload}>
            <DownloadSimple className="size-4" aria-hidden />
            {t("download")}
          </Button>
        </div>
      </div>
      {/* A fixed-height frame: the CV scrolls inside it, so the application below stays close. */}
      {/* tabIndex: a scrollable frame must be reachable by keyboard to scroll it. */}
      <div tabIndex={0} role="region" aria-label={t("previewLabel", { name: applicant.fullName })} className="max-h-112 overflow-y-auto overscroll-contain rounded-box border">

        <PdfFirstPage
          url={url}
          label={t("previewLabel", { name: applicant.fullName })}
          onPageCount={setPageCount}
        />
      </div>
    </div>
  );
}
