"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Skeleton } from "@/shared/ui/skeleton";
import { Button } from "@/shared/ui/button";
import { fetchCvLink } from "../services/recruitment-service";
import { useCvPreviewUrl } from "../hooks/use-cv-preview-url";
import type { Applicant } from "../models/applicant";
import { CvPreview } from "./cv-preview";

// The CV in the panel (FR-32): a preview from a short-lived link, and Open and Download that each ask for a new one.
export function CvSection({ applicant }: { applicant: Applicant }) {
  const t = useTranslations("applicants.cv");
  const preview = useCvPreviewUrl(applicant.id);

  async function openLink(disposition: "inline" | "attachment") {
    try {
      const url = await fetchCvLink(applicant.id, disposition);
      if (disposition === "inline") {
        window.open(url, "_blank", "noopener,noreferrer");
      } else {
        // An attachment link saves the file and leaves the page where it is.
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = applicant.cv.fileName;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
      }
    } catch {
      toast.error(t("linkFailed"));
    }
  }

  if (preview.status === "loading") {
    return <Skeleton aria-label={t("loading")} className="aspect-[1/1.414] w-full rounded-box" />;
  }
  if (preview.status === "error") {
    return (
      <div role="alert" className="flex flex-col items-start gap-2 text-sm">
        <p className="text-destructive">{t("linkFailed")}</p>
        <Button variant="outline" size="sm" onClick={() => openLink("attachment")}>
          {t("download")}
        </Button>
      </div>
    );
  }
  return (
    <CvPreview
      applicant={applicant}
      url={preview.url}
      onOpen={() => openLink("inline")}
      onDownload={() => openLink("attachment")}
    />
  );
}
