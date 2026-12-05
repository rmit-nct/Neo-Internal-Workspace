"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Document, Page, pdfjs } from "react-pdf";
import { Skeleton } from "@/shared/ui/skeleton";

// react-pdf 10: the worker must be set in the same module that renders <Document>,
// and this module must load in the browser only (cv-preview.tsx imports it with ssr: false).
pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export default function PdfFirstPage({
  url,
  label,
  onPageCount,
}: {
  url: string;
  label: string;
  onPageCount: (count: number) => void;
}) {
  const t = useTranslations("applicants.cv");
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>();
  const [failed, setFailed] = useState(false);

  // Render the page at the width of its frame, so it stays sharp in the panel and on phones.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const placeholder = <Skeleton className="aspect-[1/1.414] w-full rounded-none" aria-label={t("loading")} />;

  return (
    <div ref={frameRef} role="img" aria-label={label} className="w-full overflow-hidden bg-plate">
      {failed ? (
        <p className="p-4 text-sm text-destructive">{t("error")}</p>
      ) : (
        width && (
          <Document
            file={url}
            loading={placeholder}
            onLoadSuccess={({ numPages }) => onPageCount(numPages)}
            onLoadError={() => setFailed(true)}
          >
            <Page
              pageNumber={1}
              width={width}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              loading={placeholder}
            />
          </Document>
        )
      )}
    </div>
  );
}
