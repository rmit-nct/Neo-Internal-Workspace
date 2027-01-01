// Turns a message written by Admin into HTML and into plain text. The rules of a message:
//
//   an empty line starts a new paragraph      - at the start of a line makes a list
//   **bold**                                  [text](https://...) or [text](mailto:...) makes a link
//   ---  on its own line draws a line         {name} is replaced, and [text]({link}) works too
//
// Everything else is shown as it was typed. HTML is not possible: every piece of text is escaped here.
// The message is taken apart first and the values are filled in last, so a name such as "**{link}**" is
// shown as it is and never read as formatting or as a placeholder.

const INLINE = /\*\*(.+?)\*\*|\[([^[\]\n]+)\]\(([^\s)]*)\)|\{(\w+)\}/g;
const LINK = "color:#1155CC;text-decoration:underline";

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => ENTITIES[character]);

/** Addresses that may become a link: https and mailto. `local` also allows this computer. */
export function isLinkAddress(address, { local = false } = {}) {
  if (/^mailto:[^\s@?<>"']+@[^\s@?<>"']+$/.test(address)) return true;
  if (/[\s<>"'(){}\\]/.test(address) || !URL.canParse(address)) return false;
  const { protocol, hostname, username } = new URL(address);
  return !username && (protocol === "https:" || (local && protocol === "http:" && hostname === "localhost"));
}

/** `text` must be escaped already. An address that is not allowed is shown and cannot be clicked. */
export function anchor(text, address) {
  const url = escapeHtml(address);
  return isLinkAddress(address, { local: true }) ? `<a href="${url}" style="${LINK}">${text}</a>` : `${text} (${url})`;
}

/** The value of a placeholder, on one line. Without a value the email must not be sent. */
function valueOf(values, name) {
  const value = Object.hasOwn(values, name) ? values[name] : null;
  if (value === null || value === undefined) throw Error("No value for {" + name + "}");
  return String(value).replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ").trim();
}

/** Walks through one piece of text. `write` says what each part looks like. */
function convert(text, values, write) {
  let result = "";
  let done = 0;
  for (const { 0: all, 1: bold, 2: label, 3: address, 4: name, index } of text.matchAll(INLINE)) {
    result += write.text(text.slice(done, index));
    done = index + all.length;
    if (bold !== undefined) result += write.bold(convert(bold, values, write));
    else if (name !== undefined) result += write.value(name, valueOf(values, name));
    else {
      // Inside the text of a link, a value is only text: a link in a link does not exist.
      const inside = convert(label, values, { ...write, value: (_, value) => write.text(value) });
      const placeholder = /^\{(\w+)\}$/.exec(address);
      result += write.link(inside, placeholder ? valueOf(values, placeholder[1]) : address);
    }
  }
  return result + write.text(text.slice(done));
}

const HTML = {
  text: escapeHtml,
  bold: (html) => `<strong>${html}</strong>`,
  link: anchor,
  value: (name, value) => (name === "link" && isLinkAddress(value, { local: true }) ? anchor(escapeHtml(value), value) : escapeHtml(value)),
};
const TEXT = {
  text: (text) => text,
  bold: (text) => text,
  link: (text, address) => (text === address ? address : `${text} (${address.replace(/^mailto:/, "")})`),
  value: (name, value) => value,
};

const kindOf = (line) => (/^-{3,}\s*$/.test(line) ? "rule" : /^- /.test(line) ? "list" : "paragraph");
const BLOCKS = {
  rule: () => `<hr style="border:0;border-top:1px solid #C5CCD6;margin:24px 0">`,
  list: (lines) => `<ul style="margin:0 0 16px;padding-left:24px">${lines.map((line) => `<li style="margin:0 0 4px">${line}</li>`).join("")}</ul>`,
  paragraph: (lines) => `<p style="margin:0 0 16px">${lines.join("<br>")}</p>`,
};

export function messageToHtml(message, values) {
  const blocks = [];
  for (const paragraph of message.split(/\n\s*\n/)) {
    let block; // lines of the same kind belong together, but an empty line ends the block
    for (const line of paragraph.split("\n")) {
      const kind = kindOf(line);
      if (block?.kind !== kind) blocks.push((block = { kind, lines: [] }));
      block.lines.push(convert(kind === "list" ? line.slice(2) : line, values, HTML));
    }
  }
  return blocks.map(({ kind, lines }) => BLOCKS[kind](lines)).join("\n");
}

export const messageToText = (message, values) => convert(message, values, TEXT);

/** A subject has placeholders and no formatting, and is always one line. */
export const fillSubject = (subject, values) =>
  subject.replace(/\{(\w+)\}/g, (_, name) => valueOf(values, name)).replace(/\s+/g, " ").trim();

/** The addresses of all [text](address) links in a message. */
export const linkAddresses = (message) => [...message.matchAll(/\[[^[\]\n]+\]\(([^\s)]*)\)/g)].map((found) => found[1]);
