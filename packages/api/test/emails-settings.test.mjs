// The email settings over HTTP: who may use them, what is refused, the preview, and the test email.
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { as, cleanup, createApplication, openSemester, request } from "./helpers.mjs";
import { call, sql } from "./admin-desk.mjs";
import { LIMITS, PLACEHOLDERS, TEMPLATE_KEYS } from "../src/modules/emails/emails.model.mjs";
const { localDir } = await import("../database.mjs");

const URL = "/staff/emails";
const T = URL + "/templates/";
const read = async () => (await call("GET", URL, "admin")).json();
const good = { subject: "Result for {name}", message: "Hi {name}, open {link} before {deadline}." };
const signature = {
  clubName: "Demo Club", campus: "Demo Campus", address: "1 Demo Street",
  links: [{ label: "Website", url: "https://example.org/" }],
  officers: [{ name: "Demo An", title: "President", email: "an@example.org", phone: "+84 900 000 001" }],
};
const outbox = async () => (await readdir(localDir)).filter((name) => name.startsWith("test-"));

/** The request is refused with this message. */
async function refused(r, message, status = 400) {
  const answer = await r;
  assert.equal(answer.statusCode, status, answer.body);
  assert.match(answer.json().error, message);
}

describe("email settings", () => {
  before(openSemester);
  beforeEach(async () => {
    await sql("DELETE FROM niw_private.email_template");
    await sql("DELETE FROM niw_private.email_signature");
  });
  after(cleanup);

  it("are only for Admin, on every address, and not for another website", async () => {
    const routes = [["GET", URL], ["PUT", URL + "/signature", signature], ["PUT", T + "cvPassed", good], ["DELETE", T + "cvPassed"],
      ["POST", T + "cvPassed/preview", {}], ["POST", T + "cvPassed/test", {}]];
    for (const [method, route, body] of routes) {
      assert.equal((await call(method, route, null, body)).statusCode, 401, method + route);
      for (const who of ["tech-manager", "tech-member"]) assert.equal((await call(method, route, who, body)).statusCode, 403, method + route + who);
      if (method === "GET") continue;
      const crossSite = { ...as("admin"), "content-type": "application/json", "sec-fetch-site": "cross-site" };
      assert.equal((await request(method, route, JSON.stringify(body ?? {}), crossSite)).statusCode, 403, method + route);
    }
    assert.equal((await sql("SELECT 1 FROM niw_private.email_template")).length + (await outbox()).length, 0);
  });

  it("start with the defaults and list the placeholders", async () => {
    const { templates, signature: block, limits } = await read();
    assert.deepEqual(templates.map((t) => t.key), TEMPLATE_KEYS);
    for (const t of templates) {
      assert.deepEqual([t.isDefault, t.updatedAt, t.subject, t.message], [true, null, t.default.subject, t.default.message]);
      assert.deepEqual(t.placeholders.map((p) => p.name), Object.keys(PLACEHOLDERS[t.key]));
      assert.equal((await call("PUT", T + t.key, "admin", t.default)).statusCode, 200); // the defaults pass the checks
    }
    assert.deepEqual(templates[0].placeholders[2],
      { name: "link", descriptionKey: "placeholder.link", requiredGroup: "link", inSubject: false, sample: "https://example.org/interview#sample-link" });
    assert.deepEqual(block, { clubName: "NEO Culture Tech", campus: "", address: "", links: [], officers: [] });
    assert.deepEqual(limits, LIMITS);
  });

  it("save one template and reset it", async () => {
    const saved = await call("PUT", T + "cvPassed", "admin", { subject: " " + good.subject, message: "Hi {name},\r\n\r\n[Choose]({link}) before {deadlineVi}\u0007\n" });
    assert.equal(saved.statusCode, 200, saved.body);
    const { subject, message, isDefault, updatedAt } = saved.json();
    assert.deepEqual([subject, message, isDefault], [good.subject, "Hi {name},\n\n[Choose]({link}) before {deadlineVi}", false]);
    assert.ok(updatedAt);
    const { templates } = await read();
    assert.deepEqual([templates[0], templates[1].isDefault], [saved.json(), true]);
    for (let i = 0; i < 2; i++) { // a second reset changes nothing
      const reset = (await call("DELETE", T + "cvPassed", "admin")).json();
      assert.deepEqual([reset.isDefault, reset.updatedAt, reset.subject], [true, null, reset.default.subject]);
    }
  });

  it("refuse a template with wrong or missing placeholders, and name them", async () => {
    const put = (key, body) => call("PUT", T + key, "admin", { ...good, ...body });
    await refused(put("cvPassed", { message: good.message + " {room} {Name}" }), /message cannot use \{room\}, \{Name\}\. It can use \{name\}/);
    await refused(put("cvPassed", { subject: "{link}" }), /subject cannot use \{link\}/);
    await refused(put("cvPassed", { message: "Hi {name}" }), /needs \{link\}, \{deadline\} or \{deadlineVi\}\./);
    await refused(put("interviewConfirmation", { subject: "S", message: "Hi" }), /needs \{date\} or \{dateVi\}, \{time\} or \{timeVi\}, \{room\}\./);
    await refused(put("accepted", { subject: "S", message: "Hi" }), /needs \{department\}/);
    await refused(put("cvPassed", { message: good.message + " {name" }), /without its other half/);
    await refused(put("toString", {}), /Unknown email template/, 404);
    assert.equal((await sql("SELECT 1 FROM niw_private.email_template")).length, 0);
  });

  it("refuse unsafe links, line breaks in a subject, and text that is too long", async () => {
    const put = (body) => call("PUT", T + "cvPassed", "admin", { ...good, ...body });
    for (const address of ["javascript:alert(1)", "data:text/html,x", "http://example.org", "https://example.org/{name}", "{name}", ""])
      await refused(put({ message: `${good.message} **[x](${address})**` }), /not allowed|cannot use|without its other half/);
    for (const subject of ["a\nb", "a\r\nBcc: x@example.org", "a\u2028b"]) await refused(put({ subject }), /subject must be one line/);
    await refused(put({ subject: "x".repeat(LIMITS.subject + 1) }), /subject can have 150/);
    await refused(put({ message: "x".repeat(LIMITS.message + 1) }), /message can have 3000/);
    await refused(put({ subject: " " }), /subject is required/);
    await refused(put({ message: 5 }), /message must be text/);
    await refused(put({ extra: 1 }), /unknown field: extra/);
  });

  it("save the signature, drop empty rows, and refuse wrong ones", async () => {
    const put = (body) => call("PUT", URL + "/signature", "admin", body);
    const empty = { label: "", url: "" };
    const saved = await put({ ...signature, links: [empty, ...signature.links], officers: [...signature.officers, {}] });
    assert.deepEqual([saved.statusCode, saved.json()], [200, signature]);
    assert.deepEqual((await read()).signature, signature);
    const row = signature.officers[0];
    const bad = [
      [{ links: [{ label: "x", url: "http://example.org" }] }, /links\[0\]\.url must be .*https/],
      [{ links: [{ label: "x", url: "javascript:alert(1)" }] }, /links\[0\]\.url/],
      [{ links: [{ label: "", url: "https://example.org" }] }, /links\[0\]\.label is required/],
      [{ links: Array(6).fill(signature.links[0]) }, /links can have 5/],
      [{ officers: Array(9).fill(row) }, /officers can have 8/],
      [{ officers: [{ ...row, name: "" }] }, /officers\[0\]\.name is required/],
      [{ officers: [row, { ...row, email: "a@example.org?bcc=b@example.org" }] }, /officers\[1\]\.email/],
      [{ officers: [{ ...row, phone: "call me" }] }, /officers\[0\]\.phone/],
      [{ officers: [{ ...row, title: "a\nb" }] }, /officers\[0\]\.title must be one line/],
      [{ clubName: "x".repeat(81) }, /clubName can have 80/],
      [{ officers: "x" }, /officers must be a list/],
      [{ logo: "x" }, /unknown field: logo/],
      [[], /must be an object/],
    ];
    for (const [body, message] of bad) await refused(put(Array.isArray(body) ? body : { ...signature, ...body }), message);
    assert.deepEqual((await read()).signature, signature);
  });

  it("the longest allowed draft fits in a request", async () => {
    const wide = (n) => "ệ".repeat(n); // 3 bytes, the widest Vietnamese letters
    const draft = {
      subject: wide(LIMITS.subject), message: wide(LIMITS.message - 40) + "{link} {deadline}",
      signature: {
        clubName: wide(LIMITS.clubName), campus: wide(LIMITS.campus), address: wide(LIMITS.address),
        links: Array(LIMITS.links).fill({ label: wide(LIMITS.label), url: "https://example.org/".padEnd(LIMITS.url, "x") }),
        officers: Array(LIMITS.officers).fill({ name: wide(LIMITS.name), title: wide(LIMITS.title), email: "@example.org".padStart(LIMITS.email, "x"), phone: "0".repeat(LIMITS.phone) }),
      },
    };
    const r = await call("POST", T + "cvPassed/preview", "admin", draft);
    assert.equal(r.statusCode, 200, r.body.slice(0, 200));
  });

  it("preview what is saved or a draft, with made-up values and the logo, and save nothing", async () => {
    const real = await createApplication({ fullName: "Demo Real Person" });
    const preview = async (key, body) => (await call("POST", `${T}${key}/preview`, "admin", body)).json();
    for (const key of TEMPLATE_KEYS) {
      const email = await preview(key);
      assert.deepEqual(Object.keys(email), ["subject", "html", "text"]);
      assert.match(email.html, /<img src="data:image\/png;base64,/);
      for (const part of [email.html, email.text]) {
        assert.match(part, /Nguyễn Văn A/);
        assert.doesNotMatch(part, /cid:|\{\w+\}|undefined|null/);
        assert.ok(![real.id, real.email, "Demo Real Person"].some((value) => part.includes(value)));
      }
    }
    const draft = await preview("cvPassed", { ...good, signature });
    assert.equal(draft.subject, "Result for Nguyễn Văn A");
    assert.match(draft.text, /^Hi Nguyễn Văn A, open https:\/\/example\.org\/interview#sample-link before [^]*Demo An \| President \|/);
    assert.equal((await preview("cvPassed", { subject: "Only this" })).subject, "Only this"); // the message is the saved one
    assert.deepEqual([(await read()).templates[0].isDefault, (await read()).signature.officers], [true, []]);
    await refused(call("POST", T + "cvPassed/preview", "admin", { message: "{nope}" }), /\{nope\}/);
  });

  it("send a test only to the Admin who asks, at most 5 times in 15 minutes", async () => {
    const me = (await call("GET", "/staff/me", "admin")).json().name;
    await refused(call("POST", T + "cvPassed/test", "admin", { to: "someone@example.com" }), /unknown field: to/);

    // As it would go to the provider: the test's own sign-in service also uses fetch, so pass that on.
    const signIn = globalThis.fetch;
    const sent = [];
    let accepts = true;
    globalThis.fetch = async (url, options) => {
      if (!String(url).startsWith("https://api.resend.com/")) return signIn(url, options);
      sent.push({ ...JSON.parse(options.body), key: options.headers["Idempotency-Key"] });
      return { ok: accepts };
    };
    process.env.RESEND_API_KEY = "test-only";
    try {
      const r = await call("POST", T + "cvPassed/test", "admin", { ...good, signature });
      assert.deepEqual([r.statusCode, r.json()], [200, { sentTo: me }]);
      accepts = false;
      await refused(call("POST", T + "accepted/test", "admin"), /Could not send the test email/, 503);
    } finally {
      delete process.env.RESEND_API_KEY;
      globalThis.fetch = signIn;
    }
    assert.deepEqual([sent[0].to, sent[0].subject], [me, "[Test] Result for Nguyễn Văn A"]);
    assert.match(sent[0].text, /interview#sample-link/);
    assert.match(sent[0].html, /<img src="cid:nct-logo"/);
    assert.deepEqual(sent[0].attachments.map((a) => [a.content_id, a.content_type]), [["nct-logo", "image/png"]]);
    assert.notEqual(sent[0].key, sent[1].key);

    // On this computer it becomes a text file and an HTML file.
    for (let i = 0; i < 3; i++) assert.equal((await call("POST", T + "accepted/test", "admin")).statusCode, 200);
    const files = await outbox();
    assert.equal(files.length, 6);
    assert.match(await readFile(path.join(localDir, files.find((f) => f.endsWith(".mail"))), "utf8"), /^\[Test\] NEO Culture Tech: welcome/);
    assert.match(await readFile(path.join(localDir, files.find((f) => f.endsWith(".html"))), "utf8"), /<img src="data:image\/png/);
    await refused(call("POST", T + "accepted/test", "admin"), /Too many requests/, 429);
  });
});
