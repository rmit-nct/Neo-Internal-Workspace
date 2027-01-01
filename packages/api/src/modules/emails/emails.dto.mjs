// Checks what the browser sends to the email routes. Each function returns the clean value or stops with
// a message that names the field. Placeholders and links in a template are checked in emails.rules.mjs.

import { reject } from "../../shared/http-error.mjs";
import { isLinkAddress } from "./emails.format.mjs";
import { LIMITS, TEMPLATE_KEYS } from "./emails.model.mjs";

const EMAIL = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/;
const PHONE = /^\+?[\d ().-]{6,}$/;
const LINE_BREAK = /[\n\r\u2028\u2029]/;

/** An object with only these fields. */
function objectOf(name, value, fields) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) reject(`${name} must be an object.`);
  const unknown = Object.keys(value).find((field) => !fields.includes(field));
  if (unknown !== undefined) reject(`${name} has an unknown field: ${unknown.slice(0, 40)}.`);
  return value;
}

/** Text without control characters. Line breaks become \n. */
function text(name, value, max) {
  if (typeof value !== "string") reject(`${name} must be text.`);
  const clean = value.replace(/\r\n?|[\u2028\u2029]/g, "\n").replace(/\t/g, " ").replace(/[^\P{Cc}\n]/gu, "").trim();
  if (clean.length > max) reject(`${name} can have ${max} characters at most.`);
  return clean;
}

function line(name, value, max) {
  if (typeof value === "string" && LINE_BREAK.test(value.trim())) reject(`${name} must be one line.`);
  return text(name, value, max);
}

const filledIn = (name, value) => value || reject(`${name} is required.`);
const subject = (value) => filledIn("subject", line("subject", value, LIMITS.subject));
const message = (value) => filledIn("message", text("message", value, LIMITS.message));

export function templateParams(params) {
  if (!TEMPLATE_KEYS.includes(params.key)) reject("Unknown email template.", 404);
  return params;
}

export function templateBody(body) {
  const given = objectOf("The request", body, ["subject", "message"]);
  return { subject: subject(given.subject), message: message(given.message) };
}

/** For a preview and a test email. What is missing is taken from what was saved. */
export function draftBody(body = {}) {
  const given = objectOf("The request", body, ["subject", "message", "signature"]);
  return {
    ...(given.subject !== undefined && { subject: subject(given.subject) }),
    ...(given.message !== undefined && { message: message(given.message) }),
    ...(given.signature !== undefined && { signature: signatureBody(given.signature) }),
  };
}

/** A part that is missing or "" is left out of the emails. */
export function signatureBody(body) {
  const { clubName = "", campus = "", address = "", links = [], officers = [] } =
    objectOf("signature", body, ["clubName", "campus", "address", "links", "officers"]);
  return {
    clubName: line("clubName", clubName, LIMITS.clubName),
    campus: line("campus", campus, LIMITS.campus),
    address: line("address", address, LIMITS.address),
    links: rows("links", links, LIMITS.links, link),
    officers: rows("officers", officers, LIMITS.officers, officer),
  };
}

/** Rows that are completely empty are dropped. */
function rows(name, value, max, check) {
  if (!Array.isArray(value)) reject(`${name} must be a list.`);
  if (value.length > max) reject(`${name} can have ${max} entries at most.`);
  return value.map((row, i) => check(`${name}[${i}]`, row)).filter(Boolean);
}

function link(name, value) {
  const { label = "", url = "" } = objectOf(name, value, ["label", "url"]);
  const clean = { label: line(name + ".label", label, LIMITS.label), url: line(name + ".url", url, LIMITS.url) };
  if (!clean.label && !clean.url) return null;
  filledIn(name + ".label", clean.label);
  if (!clean.url.startsWith("https://") || !isLinkAddress(clean.url)) reject(`${name}.url must be an address that starts with https://.`);
  return clean;
}

function officer(place, value) {
  const { name = "", title = "", email = "", phone = "" } = objectOf(place, value, ["name", "title", "email", "phone"]);
  const clean = {
    name: line(place + ".name", name, LIMITS.name),
    title: line(place + ".title", title, LIMITS.title),
    email: line(place + ".email", email, LIMITS.email),
    phone: line(place + ".phone", phone, LIMITS.phone),
  };
  if (!Object.values(clean).some(Boolean)) return null;
  filledIn(place + ".name", clean.name);
  if (clean.email && !EMAIL.test(clean.email)) reject(`${place}.email must be an email address.`);
  if (clean.phone && !PHONE.test(clean.phone)) reject(`${place}.phone must be a phone number.`);
  return clean;
}
