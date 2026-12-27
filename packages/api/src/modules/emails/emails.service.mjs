// Reading and changing the email templates and the signature, and showing how an email will look.

import { randomUUID } from "node:crypto";
import { reject } from "../../shared/http-error.mjs";
import { send as sendMail, showInlineImages } from "../../shared/mailer.mjs";
import { composeEmail } from "./emails.compose.mjs";
import { DEFAULT_TEMPLATES, UPDATE_NOTICE } from "./emails.defaults.mjs";
import { LIMITS, NOT_IN_SUBJECT, PLACEHOLDERS, TEMPLATE_KEYS } from "./emails.model.mjs";
import * as emails from "./emails.repository.mjs";
import { checkTemplate } from "./emails.rules.mjs";

// Made-up values for the preview and the test email. Never use a real person's data or link here.
const SAMPLE = {
  name: "Nguyễn Văn A",
  departments: "Tech / HR",
  department: "Tech",
  link: "https://example.org/interview#sample-link",
  deadline: "Wednesday 20 January 2027, 23:59",
  deadlineVi: "20/01/2027, 23:59",
  date: "Monday 25 January 2027",
  dateVi: "25/01/2027",
  time: "09:00 to 09:30",
  timeVi: "09:00 đến 09:30",
  room: "1.2.3",
};

export async function getEmails({ sql }) {
  const saved = await emails.listSavedTemplates(sql);
  return {
    templates: TEMPLATE_KEYS.map((key) => describe(key, saved.find((template) => template.key === key))),
    signature: await emails.findSignature(sql),
    updateNotice: UPDATE_NOTICE,
    limits: LIMITS,
  };
}

/** One template as the settings page needs it. `saved` is undefined while the default is used. */
function describe(key, saved) {
  const byDefault = DEFAULT_TEMPLATES[key];
  const { subject, message } = saved ?? byDefault;
  return {
    key, subject, message,
    isDefault: subject === byDefault.subject && message === byDefault.message,
    updatedAt: saved?.updatedAt ?? null,
    default: byDefault,
    placeholders: Object.entries(PLACEHOLDERS[key]).map(([name, group]) => ({
      name,
      descriptionKey: "placeholder." + name,
      requiredGroup: group,
      inSubject: !NOT_IN_SUBJECT.includes(name),
      sample: SAMPLE[name],
    })),
  };
}

async function getTemplate(sql, key) {
  return describe(key, (await emails.listSavedTemplates(sql)).find((template) => template.key === key));
}

export async function changeTemplate({ sql }, staff, key, template) {
  checkTemplate(key, template);
  await emails.saveTemplate(sql, key, template, staff.id);
  return getTemplate(sql, key);
}

export async function resetTemplate({ sql }, key) {
  await emails.deleteTemplate(sql, key);
  return getTemplate(sql, key);
}

export async function changeSignature({ sql }, staff, signature) {
  await emails.saveSignature(sql, signature, staff.id);
  return emails.findSignature(sql);
}

/** `draft` may hold a subject, a message and a signature that are not saved. The rest is what was saved. */
async function composeSample(sql, key, { signature, ...draft }) {
  const settings = await emails.loadEmailSettings(sql);
  const template = { ...settings.templates[key], ...draft };
  checkTemplate(key, template);
  return composeEmail(key, SAMPLE, { templates: { [key]: template }, signature: signature ?? settings.signature });
}

export async function previewEmail({ sql }, key, draft) {
  const { subject, html, text, attachments } = await composeSample(sql, key, draft);
  return { subject, html: showInlineImages(html, attachments), text };
}

/** Only to the Admin who asks. The name of an account is its email address (see auth.mjs). */
export async function sendTestEmail({ sql, send = sendMail }, staff, key, draft) {
  const email = await composeSample(sql, key, draft);
  try {
    // Every test is a new email, so its key is new too.
    await send({ ...email, to: staff.name, subject: "[Test] " + email.subject, key: "test-" + randomUUID() });
  } catch {
    reject("Could not send the test email. Try again.", 503);
  }
  return { sentTo: staff.name };
}
