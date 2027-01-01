"use client";

import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/shared/ui/skeleton";
import { AdminOnly } from "../components/admin-only";
import { EmailList, emailNames } from "../components/email-list";
import { LeaveDialog } from "../components/leave-dialog";
import { LoadError } from "@/shared/components/load-error";
import { PageBand } from "@/shared/components/page-band";
import { SignatureEditor } from "../components/signature-editor";
import { TemplateEditor } from "../components/template-editor";
import { useLoad } from "@/shared/hooks/use-load";
import { useUnsavedWarning } from "../hooks/use-unsaved-warning";
import type { EmailTemplate, Signature } from "../models/emails";
import { fetchEmails } from "../services/email-service";

// /admin/emails (docs/spec/SPEC-interview-slots.md, "Emails"): the text of every email to applicants, and the part
// under all of them. ?email=accepted opens one of them.
export function EmailsView() {
  return (
    <AdminOnly>
      <EmailEditor />
    </AdminOnly>
  );
}

function EmailEditor() {
  const t = useTranslations("admin.emails");
  const { state, retry, setData } = useLoad(fetchEmails, true);
  const wanted = useSearchParams().get("email");
  const active = emailNames.find((name) => name === wanted) ?? emailNames[0];

  const [unsaved, setUnsaved] = useState<string[]>([]);
  const onUnsaved = useCallback((name: string, isUnsaved: boolean) => {
    setUnsaved((current) => [...current.filter((other) => other !== name), ...(isUnsaved ? [name] : [])]);
  }, []);
  const leaving = useUnsavedWarning(unsaved.length > 0);

  // Always from the newest data: two saves can be on their way at the same time.
  const onTemplate = (saved: EmailTemplate) =>
    setData((emails) => ({ ...emails, templates: emails.templates.map((template) => (template.key === saved.key ? saved : template)) }));
  const onSignature = (signature: Signature) => setData((emails) => ({ ...emails, signature }));

  return (
    <div className="pb-12">
      <PageBand title={t("title")}>
        <p className="max-w-[70ch] text-md text-muted-foreground">{t("description")}</p>
      </PageBand>

      <div className="mt-4 px-4 md:px-8">
        {state.status === "loading" && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t("loading")}</span>
            <div aria-hidden className="grid gap-2 lg:ml-60 xl:grid-cols-2">
              <Skeleton className="h-[40rem] rounded-box" />
              <Skeleton className="h-[40rem] rounded-box" />
            </div>
          </div>
        )}
        {state.status === "error" && <LoadError failure={state.failure} onRetry={retry} />}
        {state.status === "ready" && (
          <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <EmailList active={active} unsaved={unsaved} />
            <div className="glass-table min-w-0 rounded-box border p-1.5 md:p-2">
              {state.data.templates.map((template) => (
                <TemplateEditor
                  key={template.key}
                  template={template}
                  emails={state.data}
                  active={template.key === active}
                  onSaved={onTemplate}
                  onUnsaved={onUnsaved}
                />
              ))}
              <SignatureEditor emails={state.data} active={active === "signature"} onSaved={onSignature} onUnsaved={onUnsaved} />
            </div>
          </div>
        )}
      </div>
      <LeaveDialog open={leaving.asking} onStay={leaving.stay} onLeave={leaving.leave} onCloseAutoFocus={leaving.returnFocus} />
    </div>
  );
}
