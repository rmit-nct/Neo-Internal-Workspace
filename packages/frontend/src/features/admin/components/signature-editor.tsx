"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useEmailForm } from "../hooks/use-email-form";
import { checkSignature } from "../models/email-errors";
import type { Emails, Signature } from "../models/emails";
import { toDraft, toSignature, withId, type SignatureDraft } from "../models/signature-form";
import { saveSignature } from "../services/email-service";
import { EmailTextField } from "./email-field";
import { EmailFormFrame } from "./email-form-frame";
import { EmailPreviewPanel } from "./email-preview-panel";
import { SignatureRows } from "./signature-rows";

/** The part under every email. It is saved once and is the same in all of them. */
export function SignatureEditor({
  emails,
  active,
  onSaved,
  onUnsaved,
}: {
  emails: Emails;
  active: boolean;
  onSaved: (signature: Signature) => void;
  onUnsaved: (name: string, unsaved: boolean) => void;
}) {
  const t = useTranslations("admin.emails");
  const { limits, signature } = emails;
  const saved = useMemo(() => toDraft(signature), [signature]);
  const form = useEmailForm<SignatureDraft>("signature", {
    saved,
    check: (draft) => checkSignature(toSignature(draft), limits),
    save: async (draft) => onSaved(await saveSignature(toSignature(draft))),
  });
  const { values, change } = form;

  return (
    <EmailFormFrame
      form={form}
      title={t("names.signature")}
      description={t("when.signature")}
      active={active}
      onUnsaved={onUnsaved}
      aside={
        // A short stand-in for the message, so that the signature is in view. This email needs no details in it.
        <EmailPreviewPanel
          form={form}
          templateKey="cvNotPassed"
          draft={{ subject: t("names.signature"), message: t("standIn"), signature: toSignature(values) }}
          version=""
          active={active}
        />
      }
    >
      {(["clubName", "campus", "address"] as const).map((field) => (
        <EmailTextField
          key={field}
          form={form}
          field={field}
          label={t(`fields.${field}`)}
          value={values[field]}
          onChange={(value) => change({ ...values, [field]: value })}
        />
      ))}

      <SignatureRows
        form={form}
        list="officers"
        rows={values.officers}
        max={limits.officers}
        fields={[
          { name: "name", label: t("rows.fields.name"), type: "text" },
          { name: "title", label: t("rows.fields.title"), type: "text" },
          { name: "email", label: t("rows.fields.email"), type: "email" },
          { name: "phone", label: t("rows.fields.phone"), type: "tel" },
        ]}
        onChange={(officers) => change({ ...values, officers })}
        newRow={() => withId({ name: "", title: "", email: "", phone: "" })}
      />
      <SignatureRows
        form={form}
        list="links"
        rows={values.links}
        max={limits.links}
        fields={[
          { name: "label", label: t("rows.fields.label"), type: "text" },
          { name: "url", label: t("rows.fields.url"), type: "url" },
        ]}
        onChange={(links) => change({ ...values, links })}
        newRow={() => withId({ label: "", url: "" })}
      />
    </EmailFormFrame>
  );
}
