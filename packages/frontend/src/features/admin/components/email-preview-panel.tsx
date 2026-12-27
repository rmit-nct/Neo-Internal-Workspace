"use client";

import { useTranslations } from "next-intl";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import type { EmailForm } from "../hooks/use-email-form";
import { useEmailPreview } from "../hooks/use-email-preview";
import { useTestEmail } from "../hooks/use-test-email";
import type { Emails, TemplateKey } from "../models/emails";
import type { EmailDraft } from "../services/email-service";
import { FormNote } from "./form-footer";

/** How the email looks for a made-up person, and a test of it to the Admin's own address. */
export function EmailPreviewPanel<T>({
  form,
  templateKey,
  draft,
  version,
  active,
  updateNotice,
}: {
  form: EmailForm<T>;
  templateKey: TemplateKey;
  /** What is on the screen, saved or not. */
  draft: EmailDraft;
  version: string;
  active: boolean;
  updateNotice?: Emails["updateNotice"];
}) {
  const t = useTranslations("admin.emails.preview");
  const { preview, state, retry } = useEmailPreview(templateKey, form.valid ? draft : null, version, active);
  const { sending, result, send } = useTestEmail(templateKey, form, draft);
  const titleId = `${form.name}-preview`;
  const failed = state === "failed" || state === "busy";

  return (
    <section id={`${titleId}-panel`} aria-labelledby={titleId} className="flex scroll-mt-20 min-w-0 flex-col gap-4 rounded-box border bg-card p-4 sm:p-6 xl:sticky xl:top-20">
      <div className="flex flex-col gap-1">
        <h3 id={titleId} className="text-lg font-semibold">
          {t("title")}
        </h3>
        <p className="max-w-[70ch] text-sm text-muted-foreground">{t("sample")}</p>
        <p role={failed ? "alert" : undefined} className={cn("flex min-h-5 flex-wrap items-center gap-x-3 text-sm", failed && "text-destructive")}>
          {t(`state.${state}`)}
          {failed && (
            <Button type="button" variant="link" size="sm" className="h-5 px-0" onClick={retry}>
              {t("retry")}
            </Button>
          )}
        </p>
      </div>

      {preview ? (
        <Tabs defaultValue="email" className="min-w-0 gap-3">
          <TabsList aria-label={t("views")}>
            <TabsTrigger value="email">{t("asEmail")}</TabsTrigger>
            <TabsTrigger value="text">{t("asText")}</TabsTrigger>
          </TabsList>
          <p className="min-w-0 wrap-anywhere">
            <span className="text-muted-foreground">{t("subject")}: </span>
            <span className="font-medium">{preview.subject}</span>
          </p>
          {/* The email and the text scroll and take the focus themselves, so the panels around them do not. */}
          <TabsContent value="email" tabIndex={-1} className="rounded-control focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
            {/* The sandbox allows nothing: no scripts and no forms. The base makes every link want a new tab, which the
                sandbox refuses, so a click cannot replace the email with another page. */}
            <iframe
              title={t("frameTitle")}
              sandbox=""
              srcDoc={preview.html.replace(/<head>/i, '<head><base target="_blank">')}
              className="block h-[34rem] w-full rounded-control border bg-white"
            />
          </TabsContent>
          <TabsContent value="text" tabIndex={-1}>
            <pre
              tabIndex={0}
              aria-label={t("asText")}
              className="h-[34rem] overflow-y-auto rounded-control border bg-background p-4 font-sans whitespace-pre-wrap wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {preview.text}
            </pre>
          </TabsContent>
        </Tabs>
      ) : (
        !failed && state !== "paused" && <Skeleton aria-hidden className="h-[34rem] rounded-control" />
      )}

      {updateNotice && (
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-medium">{t("notice")}</p>
          <p className="max-w-[70ch] text-muted-foreground">{t("noticeHelp")}</p>
          <blockquote className="border-l-2 pl-3 whitespace-pre-line">{updateNotice.message}</blockquote>
        </div>
      )}

      <div className="flex flex-col gap-5 border-t pt-4">
        <div className="flex flex-col gap-2">
          <Button type="button" variant="outline" className="self-start" onClick={() => void send()} aria-busy={sending || undefined}>
            <PaperPlaneTilt aria-hidden />
            {t(sending ? "test.sending" : "test.button")}
          </Button>
          <p className="max-w-[70ch] text-sm text-muted-foreground">{t("test.help")}</p>
        </div>
        <FormNote good={result?.code === "sent"}>
          {result && (result.code === "sent" ? t("test.sent", { address: result.to }) : t(`test.${result.code}`))}
        </FormNote>
      </div>
    </section>
  );
}
