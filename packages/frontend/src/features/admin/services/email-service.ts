import { apiDelete, apiGet, apiPost, apiPut } from "@/shared/lib/api";
import {
  emailsSchema, previewSchema, signatureSchema, templateSchema, testSentSchema,
  type EmailText, type Signature, type TemplateKey,
} from "../models/emails";

// Every call of the emails page, for Admin only. The server checks the role again on each one.
const template = (key: TemplateKey) => `/staff/emails/templates/${key}`;

export const fetchEmails = (signal?: AbortSignal) => apiGet("/staff/emails", emailsSchema, signal);
export const saveTemplate = (key: TemplateKey, text: EmailText) => apiPut(template(key), text, templateSchema);
/** Goes back to the text the app came with. */
export const resetTemplate = (key: TemplateKey) => apiDelete(template(key), templateSchema);
export const saveSignature = (signature: Signature) => apiPut("/staff/emails/signature", signature, signatureSchema);

/** What is on the screen, saved or not. What is left out is taken from what was saved. */
export type EmailDraft = Partial<EmailText> & { signature?: Signature };
export const previewEmail = (key: TemplateKey, draft: EmailDraft, signal?: AbortSignal) =>
  apiPost(`${template(key)}/preview`, draft, previewSchema, signal);
/** Sends a real email, to the account that is signed in. */
export const sendTestEmail = (key: TemplateKey, draft: EmailDraft) => apiPost(`${template(key)}/test`, draft, testSentSchema);
