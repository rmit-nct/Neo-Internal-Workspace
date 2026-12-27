// What can be wrong in the email forms, as pure functions. The checks repeat the server's rules
// (packages/api/src/modules/emails: emails.dto.mjs and emails.rules.mjs), so a mistake shows before saving, in the
// person's language. The server checks everything again, and `errorNamedIn` reads its answer.

import type { EmailTemplate, EmailText, Limits, Placeholder, Signature } from "./emails";

export type EmailError =
  | { code: "required" | "oneLine" | "linkUrl" | "email" | "phone" | "brace" | "refused" }
  | { code: "tooLong"; max: number }
  | { code: "unknownPlaceholder"; names: string[] }
  /** Each entry is one thing that is missing. Any one placeholder of an entry is enough. */
  | { code: "missingPlaceholder"; groups: string[][] }
  | { code: "badLink"; address: string };
/** By field: "subject", "clubName", "officers[0].email". */
export type EmailErrors = Record<string, EmailError>;

const EMAIL = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/;
const PHONE = /^\+?[\d ().-]{6,}$/;

/** Addresses that may become a link in an email. */
function isLinkAddress(address: string): boolean {
  if (/^mailto:[^\s@?<>"']+@[^\s@?<>"']+$/.test(address)) return true;
  if (/[\s<>"'(){}\\]/.test(address) || !URL.canParse(address)) return false;
  const { protocol, username } = new URL(address);
  return !username && protocol === "https:";
}

function checkText(value: string, max: number, required: boolean): EmailError | null {
  const clean = value.trim();
  if (!clean) return required ? { code: "required" } : null;
  return clean.length > max ? { code: "tooLong", max } : null;
}

const placeholdersIn = (text: string) => Array.from(text.matchAll(/\{([^{}]*)\}/g), (found) => found[1]);

function checkPlaceholders(text: string, allowed: Placeholder[]): EmailError | null {
  const unknown = placeholdersIn(text).filter((name) => !allowed.some((placeholder) => placeholder.name === name));
  if (unknown.length) return { code: "unknownPlaceholder", names: [...new Set(unknown)] };
  return /[{}]/.test(text.replace(/\{[^{}]*\}/g, "")) ? { code: "brace" } : null;
}

/** The names of each needed group that the message does not use yet. */
export function missingGroups(message: string, placeholders: Placeholder[]): string[][] {
  const used = placeholdersIn(message);
  const groups = [...new Set(placeholders.flatMap(({ requiredGroup }) => requiredGroup ?? []))];
  return groups
    .map((group) => placeholders.filter((p) => p.requiredGroup === group).map((p) => p.name))
    .filter((names) => !names.some((name) => used.includes(name)));
}

function checkMessage(message: string, { placeholders }: Pick<EmailTemplate, "placeholders">, max: number): EmailError | null {
  const wrong = checkText(message, max, true) ?? checkPlaceholders(message, placeholders);
  if (wrong) return wrong;
  const groups = missingGroups(message, placeholders);
  if (groups.length) return { code: "missingPlaceholder", groups };
  const addresses = Array.from(message.matchAll(/\[[^[\]\n]+\]\(([^\s)]*)\)/g), (found) => found[1]);
  const bad = addresses.find((address) => address !== "{link}" && !isLinkAddress(address));
  return bad === undefined ? null : { code: "badLink", address: bad };
}

/** Leaves out the fields without an error. */
const onlyErrors = (found: Record<string, EmailError | null>): EmailErrors =>
  Object.fromEntries(Object.entries(found).flatMap(([field, error]) => (error ? [[field, error]] : [])));

export function checkTemplate(text: EmailText, template: Pick<EmailTemplate, "placeholders">, limits: Limits): EmailErrors {
  const forSubject = template.placeholders.filter(({ inSubject }) => inSubject);
  return onlyErrors({
    subject: checkText(text.subject, limits.subject, true) ?? checkPlaceholders(text.subject, forSubject),
    message: checkMessage(text.message, template, limits.message),
  });
}

/** In the order of the page, because the first error gets the focus. An empty row is fine: the server drops it. */
export function checkSignature({ clubName, campus, address, links, officers }: Signature, limits: Limits): EmailErrors {
  const found: Record<string, EmailError | null> = {
    clubName: checkText(clubName, limits.clubName, false),
    campus: checkText(campus, limits.campus, false),
    address: checkText(address, limits.address, false),
  };
  officers.forEach((officer, i) => {
    const { name, title, email, phone } = officer;
    if (!Object.values(officer).some((value) => value.trim())) return;
    const wrong = (value: string, pattern: RegExp) => value.trim() !== "" && !pattern.test(value.trim());
    found[`officers[${i}].name`] = checkText(name, limits.name, true);
    found[`officers[${i}].title`] = checkText(title, limits.title, false);
    found[`officers[${i}].email`] = checkText(email, limits.email, false) ?? (wrong(email, EMAIL) ? { code: "email" } : null);
    found[`officers[${i}].phone`] = checkText(phone, limits.phone, false) ?? (wrong(phone, PHONE) ? { code: "phone" } : null);
  });
  links.forEach(({ label, url }, i) => {
    if (!label.trim() && !url.trim()) return;
    const safe = url.trim().startsWith("https://") && isLinkAddress(url.trim());
    found[`links[${i}].label`] = checkText(label, limits.label, true);
    found[`links[${i}].url`] = checkText(url, limits.url, true) ?? (safe ? null : { code: "linkUrl" });
  });
  return onlyErrors(found);
}

/**
 * Finds the field and the problem in the server's English sentence, for example "officers[0].email must be an email
 * address." or "The message needs {link}.". Returns nothing when the sentence names no field.
 */
export function errorNamedIn(sentence: string): EmailErrors {
  const groupsOf = (list: string) => list.split(", ").map(placeholdersIn);
  const needs = /^The message needs (.+)\.$/.exec(sentence);
  if (needs) return { message: { code: "missingPlaceholder", groups: groupsOf(needs[1]) } };
  const cannotUse = /^The (subject|message) cannot use (.+?)\. It can use/.exec(sentence);
  if (cannotUse) return { [cannotUse[1]]: { code: "unknownPlaceholder", names: placeholdersIn(cannotUse[2]) } };
  const half = /^The (subject|message) has a \{ or \}/.exec(sentence);
  if (half) return { [half[1]]: { code: "brace" } };
  const link = /^The link address "(.*)" is not allowed/.exec(sentence);
  if (link) return { message: { code: "badLink", address: link[1] } };

  const field = /^((?:subject|message|clubName|campus|address)|(?:links|officers)\[\d+\]\.\w+) (.+)$/.exec(sentence);
  if (!field) return {};
  const [, name, problem] = field;
  const max = /^can have (\d+) characters/.exec(problem);
  if (max) return { [name]: { code: "tooLong", max: Number(max[1]) } };
  const codes = { "is required": "required", "must be one line": "oneLine", "must be an email": "email", "must be a phone": "phone", "must be an address that": "linkUrl" } as const;
  const known = Object.entries(codes).find(([start]) => problem.startsWith(start));
  return { [name]: { code: known ? known[1] : "refused" } };
}
