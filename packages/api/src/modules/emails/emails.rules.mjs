// Whether a template can be sent: only known placeholders, none of the needed ones missing, and links
// with a safe address. What a template looks like as data is checked in emails.dto.mjs.

import { reject } from "../../shared/http-error.mjs";
import { isLinkAddress, linkAddresses } from "./emails.format.mjs";
import { NOT_IN_SUBJECT, PLACEHOLDERS } from "./emails.model.mjs";

const inBraces = (names) => names.map((name) => `{${name}}`);

/** Stops with a message that names the problem. `key` must be a known template. */
export function checkTemplate(key, { subject, message }) {
  const groups = PLACEHOLDERS[key];
  const allowed = Object.keys(groups);
  checkPlaceholders("subject", subject, allowed.filter((name) => !NOT_IN_SUBJECT.includes(name)));
  const used = checkPlaceholders("message", message, allowed);

  const needed = [...new Set(Object.values(groups).filter(Boolean))];
  const missing = needed
    .map((group) => allowed.filter((name) => groups[name] === group))
    .filter((names) => !names.some((name) => used.includes(name)));
  if (missing.length) reject(`The message needs ${missing.map((names) => inBraces(names).join(" or ")).join(", ")}.`);

  const bad = linkAddresses(message).find((address) => address !== "{link}" && !isLinkAddress(address));
  if (bad !== undefined)
    reject(`The link address "${bad.slice(0, 80)}" is not allowed. Use an address that starts with https:// or mailto:${allowed.includes("link") ? ", or {link}" : ""}.`);
}

/** Returns the names that are used. */
function checkPlaceholders(field, text, allowed) {
  const used = [...text.matchAll(/\{([^{}]*)\}/g)].map((found) => found[1]);
  const unknown = [...new Set(used)].filter((name) => !allowed.includes(name));
  if (unknown.length)
    reject(`The ${field} cannot use ${inBraces(unknown).join(", ").slice(0, 200)}. It can use ${inBraces(allowed).join(", ")}.`);
  if (/[{}]/.test(text.replace(/\{[^{}]*\}/g, ""))) reject(`The ${field} has a { or } without its other half.`);
  return used;
}
