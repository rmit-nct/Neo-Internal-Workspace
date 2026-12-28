// From a template to an email: the formatting rules, the values that are filled in, and the signature.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { composeEmail, contentKey } from "../src/modules/emails/emails.compose.mjs";
import { DEFAULT_SIGNATURE } from "../src/modules/emails/emails.defaults.mjs";
import { fillSubject, messageToHtml, messageToText } from "../src/modules/emails/emails.format.mjs";
import { COLOURS } from "../src/modules/emails/emails.layout.mjs";

const plain = (html) => html.replace(/ style="[^"]*"/g, "");
const html = (message, values = {}) => plain(messageToHtml(message, values));

const signature = {
  clubName: "Demo Club", campus: "Demo Campus", address: "1 Demo Street",
  links: [{ label: "Facebook", url: "https://example.org/fb" }, { label: "Website", url: "https://example.org/?a=1&b=2" }],
  officers: [
    { name: "Demo An", title: "President", email: "an@example.org", phone: "+84 900 000 001" },
    { name: "Demo Binh", title: "", email: "", phone: "0900 000 002" },
  ],
};
const compose = (template, values = {}, block = signature, notice) =>
  composeEmail("accepted", values, { templates: { accepted: { subject: "S", message: "M", ...template } }, signature: block }, notice);

describe("the format of a message", () => {
  it("makes paragraphs, lists, lines, bold text and links", () => {
    assert.equal(html("One\ntwo\n\nThree:\n- a\n- **b**\n\n---\n\n[site](https://example.org/x)"), [
      "<p>One<br>two</p>", "<p>Three:</p>", "<ul><li>a</li><li><strong>b</strong></li></ul>", "<hr>",
      '<p><a href="https://example.org/x">site</a></p>'].join("\n"));
    assert.equal(messageToText("**One**\n\n- [site](https://example.org/x)\n- [us](mailto:us@example.org)", {}),
      "One\n\n- site (https://example.org/x)\n- us (us@example.org)");
  });

  it("escapes everything that Admin types", () => {
    assert.equal(html(`<script>alert("x")</script> & 'y' **<b>**`),
      "<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39; <strong>&lt;b&gt;</strong></p>");
    assert.equal(html('[a<i>](https://example.org/?q=1&r="><img)'), "<p>a&lt;i&gt; (https://example.org/?q=1&amp;r=&quot;&gt;&lt;img)</p>");
  });

  it("makes links only of https and mailto addresses", () => {
    for (const address of ["javascript:alert`1`", "JaVaScRiPt:x", "data:text/html,x", "http://example.org", "//example.org", "vbscript:x",
      "https://", "https://user@example.org", "mailto:", "/x", "", "http://localhost.example.org/", "http://localhost@example.org/"])
      assert.doesNotMatch(html(`[click](${address})`), /<a/, address);
  });

  it("makes the personal link clickable, on its own and as the address of a link, also on this computer", () => {
    for (const link of ["https://example.org/interview#a.b", "http://localhost:3000/interview#a.b"]) {
      assert.equal(html("{link}", { link }), `<p><a href="${link}">${link}</a></p>`);
      assert.equal(html("[Choose {name}]({link})", { link, name: "An" }), `<p><a href="${link}">Choose An</a></p>`);
      assert.equal(messageToText("[Choose]({link})", { link }), `Choose (${link})`);
      assert.equal(html("[{link}]({link})", { link }).split("<a ").length, 2); // no link in a link
    }
    assert.doesNotMatch(html("{link} [a]({link})", { link: "javascript:alert(1)" }), /<a/);
  });

  it("never reads a value as formatting, as a placeholder or as HTML", () => {
    const name = `**{room}** [x](https://example.org) <script>"'\n\n- item\u2028\r\n---`;
    const shown = "**{room}** [x](https://example.org) &lt;script&gt;&quot;&#39; - item ---";
    assert.equal(html("Hi {name}, {room}", { name, room: "$& {name}" }), `<p>Hi ${shown}, $&amp; {name}</p>`);
    assert.equal(messageToText("Hi {name}", { name }), `Hi **{room}** [x](https://example.org) <script>"' - item ---`);
    assert.equal(fillSubject("Hi {name}", { name: "An\r\nBcc: x@example.org $& {name}" }), "Hi An Bcc: x@example.org $& {name}");
  });

  it("stops when a value is missing instead of sending the placeholder", () => {
    for (const values of [{}, { name: null }]) assert.throws(() => messageToHtml("Hi {name}", values), /\{name\}/);
    assert.throws(() => messageToText("{constructor}", {}), /constructor/);
    assert.equal(html("Hi {name},", { name: "" }), "<p>Hi ,</p>");
  });
});

describe("the signature", () => {
  const order = (text, parts) => {
    const places = parts.map((part) => text.indexOf(part));
    assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), JSON.stringify(places));
  };

  it("has every part in the fixed order, in HTML and in text", () => {
    const email = compose();
    order(plain(email.html), ["<p>M</p>", '<img src="cid:nct-logo"', "Demo Club", "Demo Campus", "1 Demo Street",
      '<a href="https://example.org/fb">Facebook</a> | <a href="https://example.org/?a=1&amp;b=2">Website</a>', "<hr>",
      "Demo An | President |", '<a href="mailto:an@example.org">an@example.org</a> - +84 900 000 001', "Demo Binh<", "0900 000 002"]);
    assert.equal(email.text, `M

--
Demo Club
Demo Campus
1 Demo Street
Facebook: https://example.org/fb | Website: https://example.org/?a=1&b=2
________________________
Demo An | President |
an@example.org - +84 900 000 001
Demo Binh
0900 000 002
`);
  });

  it("leaves out the empty parts", () => {
    const email = compose({}, {}, { clubName: "Demo Club", campus: "", address: "", links: [], officers: [] });
    assert.equal(email.text, "M\n\n--\nDemo Club\n");
    assert.doesNotMatch(email.html, /<hr|<a |undefined|null|<div[^>]*><\/div>/);
    assert.match(email.html, /cid:nct-logo/);
  });

  it("starts with the club and its three links, which can be clicked, and no officers", () => {
    const { html: page } = compose({}, {}, DEFAULT_SIGNATURE);
    order(plain(page), [DEFAULT_SIGNATURE.clubName, DEFAULT_SIGNATURE.campus, DEFAULT_SIGNATURE.address,
      '<a href="https://www.facebook.com/rmit.nct">Our Facebook</a>',
      '<a href="https://www.linkedin.com/company/rmit-nct/home/">Our Linkedin</a>',
      '<a href="https://rmitnct.club/">Our Official Website</a>']);
    assert.deepEqual(DEFAULT_SIGNATURE.officers, []);
  });

  it("is in Times New Roman, like the message", () => {
    const fonts = compose().html.match(/font-family:[^;"]*/g);
    assert.deepEqual(fonts, ["font-family:'Times New Roman',Times,serif"]);
  });

  it("escapes what Admin typed in it", () => {
    const evil = `"><script>x</script>`;
    const { html: page } = compose({}, {}, {
      clubName: evil, campus: evil, address: evil, links: [{ label: evil, url: "javascript:x" }],
      officers: [{ name: evil, title: evil, email: evil, phone: evil }],
    });
    assert.doesNotMatch(page, /<script|href=/);
  });

  it("uses colours that can be read on white", () => {
    const light = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const [name, colour] of Object.entries(COLOURS)) assert.ok(1.05 / (light(colour) + 0.05) >= 4.5, name);
  });
});

describe("the email", () => {
  it("puts a notice in front of the subject and above the message", () => {
    const email = compose({}, {}, signature, { subjectPrefix: "[Updated] ", message: "Changed." });
    assert.equal(email.subject, "[Updated] S");
    assert.match(email.text, /^Changed\.\n\nM\n/);
    assert.match(plain(email.html), /<p>Changed\.<\/p>\n<p>M<\/p>/);
  });

  it("gets another key when anything in it changes, and the same key when nothing does", () => {
    const key = (...args) => contentKey("result-x", compose(...args));
    assert.equal(key(), key());
    assert.match(key(), /^result-x-[0-9a-f]{16}$/);
    const others = [key({ subject: "T" }), key({ message: "N" }), key({ message: "**M**" }), key({}, {}, { ...signature, campus: "" })];
    process.env.MAIL_FROM = "club@example.org";
    try { others.push(key()); } finally { delete process.env.MAIL_FROM; }
    assert.equal(new Set([key(), ...others]).size, 6);
  });
});
