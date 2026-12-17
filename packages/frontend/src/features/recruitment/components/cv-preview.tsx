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

export function CvPreview({ applicant, url }: { applicant: Applicant; url: string }) {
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
          <Button variant="outline" size="sm" asChild>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <ArrowSquareOut className="size-4" aria-hidden />
              {t("open")}
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={url} download={applicant.cv.fileName}>
              <DownloadSimple className="size-4" aria-hidden />
              {t("download")}
            </a>
          </Button>
        </div>
      </div>
      {/* A fixed-height frame: the CV scrolls inside it, so the application below stays close. */}
      {/* tabIndex: a scrollable frame must be reachable by keyboard to scroll it. */}
      <div tabIndex={0} className="max-h-112 overflow-y-auto overscroll-contain rounded-box border">

        <PdfFirstPage
          url={url}
          label={t("previewLabel", { name: applicant.fullName })}
          onPageCount={setPageCount}
        />
      </div>
    </div>
  );
}
