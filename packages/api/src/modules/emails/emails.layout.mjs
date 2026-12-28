// The look of every email: the message, then the signature block, always in the same order. Mail apps
// ignore style sheets, so every style is written on its element, and tables keep the width in Outlook.
// The background is always white. Mail apps with a dark mode either keep it or change text and background
// together, so the text stays readable.

import { anchor, escapeHtml } from "./emails.format.mjs";

// Contrast on white: ink 14, blue 6.4, brown 6.3 (test/emails-format.test.mjs checks 4.5 or more).
export const COLOURS = { ink: "#202944", blue: "#1155CC", brown: "#8A5300" };
const FONT = "'Times New Roman',Times,serif";
const RULE = "_".repeat(24);

/** The parts that were filled in, without the empty ones. */
const filled = (...parts) => parts.filter(Boolean);

/** "Name | Title |", the way the club writes its officers. */
const officerTitle = (name, title) => (title ? [name, " | ", title, " |"] : [name]);

export function signatureToHtml({ clubName, campus, address, links, officers }, logoSource) {
  const line = (style, html) => html && `<div style="${style}">${html}</div>`;
  const officer = ({ name, title, email, phone }) =>
    line(`font-weight:bold;color:${COLOURS.blue}`, officerTitle(name, title).map(escapeHtml).join("")) +
    line(`font-style:italic;color:${COLOURS.brown}`, filled(email && anchor(escapeHtml(email), "mailto:" + email), escapeHtml(phone)).join(" - "));
  return filled(
    `<div style="padding:8px 0 12px"><img src="${logoSource}" width="256" height="228" alt="NCT logo" style="display:block;border:0;width:256px;height:228px"></div>`,
    line(`font-weight:bold;font-size:18px;color:${COLOURS.blue}`, escapeHtml(clubName)),
    line(`color:${COLOURS.brown}`, escapeHtml(campus)),
    line(`color:${COLOURS.brown}`, escapeHtml(address)),
    line("", links.map(({ label, url }) => anchor(escapeHtml(label), url)).join(" | ")),
    officers.length > 0 && `<hr style="border:0;border-top:1px solid #C5CCD6;margin:16px 0;width:240px">`,
    ...officers.map(officer),
  ).join("\n");
}

export function signatureToText({ clubName, campus, address, links, officers }) {
  return filled(
    clubName, campus, address,
    links.map(({ label, url }) => `${label}: ${url}`).join(" | "),
    officers.length > 0 && RULE,
    officers.map(({ name, title, email, phone }) =>
      filled(officerTitle(name, title).join(""), filled(email, phone).join(" - ")).join("\n")).join("\n"),
  ).join("\n");
}

export function pageHtml(messageHtml, signatureHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
</head>
<body style="margin:0;padding:0;background-color:#FFFFFF">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF"><tr><td align="center" style="padding:24px 16px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px"><tr>
<td align="left" style="font-family:${FONT};font-size:16px;line-height:1.5;color:${COLOURS.ink};overflow-wrap:anywhere">
${messageHtml}
${signatureHtml}
</td></tr></table>
</td></tr></table>
</body>
</html>
`;
}
