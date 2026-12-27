// Makes a finished email out of a template, the signature and the values of one person.
// The logo travels inside every email (an inline image with a content id), because a hosted picture needs
// a public address, which the club does not have yet, and many mail apps block those until a click.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fillSubject, messageToHtml, messageToText } from "./emails.format.mjs";
import { pageHtml, signatureToHtml, signatureToText } from "./emails.layout.mjs";

const LOGO = {
  filename: "nct-logo.png",
  content: (await readFile(new URL("./nct-logo-mark.png", import.meta.url))).toString("base64"),
  content_type: "image/png",
  content_id: "nct-logo",
};

/**
 * `settings` comes from loadEmailSettings (emails.repository.mjs). `notice` is { subjectPrefix, message },
 * put in front of the subject and above the message. Returns what the mailer needs besides `to` and `key`.
 */
export function composeEmail(key, values, { templates, signature }, notice) {
  const template = templates[key];
  const message = notice ? notice.message + "\n\n" + template.message : template.message;
  const signatureText = signatureToText(signature);
  return {
    subject: (notice?.subjectPrefix ?? "") + fillSubject(template.subject, values),
    text: messageToText(message, values) + "\n" + (signatureText && "\n--\n" + signatureText + "\n"),
    html: pageHtml(messageToHtml(message, values), signatureToHtml(signature, "cid:" + LOGO.content_id)),
    attachments: [LOGO],
  };
}

/**
 * The key of an email: the same content always gives the same key and any other content another one.
 * The provider refuses other content under a key it knows, so everything it compares is in the hash, also
 * the sender, which may change between a failed email and its retry.
 */
export function contentKey(start, { subject, text, html, attachments }) {
  const content = JSON.stringify([process.env.MAIL_FROM ?? "", subject, text, html, attachments]);
  return start + "-" + createHash("sha256").update(content).digest("hex").slice(0, 16);
}
