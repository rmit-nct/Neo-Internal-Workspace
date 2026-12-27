// CV decisions: who may write, what each role sees, and the round rules (tracker: "Finish CV decisions").
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { as, cleanup, createApplication, openSemester, request } from "./helpers.mjs";

const json = { "content-type": "application/json" };
const put = (who, id, round, department, body) =>
  request("PUT", `/staff/applications/${id}/decisions/${round}/${department}`, JSON.stringify(body), { ...as(who), ...json });
const detail = (who, id) => request("GET", `/staff/applications/${id}`, null, as(who));
const list = (who) => request("GET", "/staff/applications", null, as(who));

describe("CV decisions", () => {
  let techMarcom, hrOnly;

  before(async () => {
    await openSemester();
    techMarcom = (await createApplication({ choice1: "technology", choice2: "contentWriter" })).id;
    hrOnly = (await createApplication({ choice1: "hr" })).id;
  });
  after(cleanup);

  it("needs a sign-in, and members cannot decide", async () => {
    assert.equal((await request("PUT", `/staff/applications/${techMarcom}/decisions/cv/tech`, "{}", json)).statusCode, 401);
    assert.equal((await put("tech-member", techMarcom, "cv", "tech", { status: "approved" })).statusCode, 403);
  });

  it("lets a manager decide for their own department and records who", async () => {
    const r = await put("tech-manager", techMarcom, "cv", "tech", { status: "approved" });
    assert.equal(r.statusCode, 200);
    const [d] = r.json().decisions;
    assert.deepEqual([d.round, d.department, d.status, d.decidedByRole], ["cv", "tech", "approved", "manager"]);
  });

  it("blocks a manager from another department's decision (403) and from an applicant outside their scope (404)", async () => {
    assert.equal((await put("tech-manager", techMarcom, "cv", "marcom", { status: "approved" })).statusCode, 403);
    assert.equal((await put("tech-manager", hrOnly, "cv", "hr", { status: "approved" })).statusCode, 404);
    assert.equal((await put("hr-manager", techMarcom, "cv", "hr", { status: "approved" })).statusCode, 404);
  });

  it("lets Admin decide for any chosen department and shows the override", async () => {
    const r = await put("admin", techMarcom, "cv", "marcom", { status: "rejected" });
    assert.equal(r.statusCode, 200);
    const marcom = r.json().decisions.find((d) => d.department === "marcom");
    assert.equal(marcom.decidedByRole, "admin");
  });

  it("refuses a department the applicant did not choose", async () => {
    assert.equal((await put("admin", hrOnly, "cv", "tech", { status: "approved" })).statusCode, 409);
  });

  it("validates the body", async () => {
    assert.equal((await put("tech-manager", techMarcom, "cv", "tech", {})).statusCode, 400);
    assert.equal((await put("tech-manager", techMarcom, "cv", "tech", { status: "maybe" })).statusCode, 400);
    assert.equal((await put("tech-manager", techMarcom, "cv", "tech", { note: "x".repeat(4001) })).statusCode, 400);
    assert.equal((await put("tech-manager", techMarcom, "nonsense", "tech", { status: "approved" })).statusCode, 404);
    assert.equal((await put("tech-manager", "not-a-uuid", "cv", "tech", { status: "approved" })).statusCode, 404);
  });

  it("changes a decision and sets it back to pending until the result is sent", async () => {
    await put("tech-manager", techMarcom, "cv", "tech", { status: "rejected" });
    let tech = (await detail("tech-manager", techMarcom)).json().decisions.find((d) => d.department === "tech");
    assert.equal(tech.status, "rejected");
    await put("tech-manager", techMarcom, "cv", "tech", { status: null });
    tech = (await detail("tech-manager", techMarcom)).json().decisions.find((d) => d.department === "tech");
    assert.equal(tech.status, null);
  });

  it("shows a manager only their own department; Admin sees both and the overall result", async () => {
    await put("tech-manager", techMarcom, "cv", "tech", { status: "approved" });
    const asTech = (await detail("tech-manager", techMarcom)).json();
    assert.deepEqual(asTech.decisions.map((d) => d.department), ["tech"]);
    assert.equal(asTech.result, undefined);
    const asMarcom = (await detail("marcom-manager", techMarcom)).json();
    assert.deepEqual(asMarcom.decisions.map((d) => d.department), ["marcom"]);
    const asAdmin = (await detail("admin", techMarcom)).json();
    assert.deepEqual(asAdmin.decisions.map((d) => d.department).sort(), ["marcom", "tech"]);
    assert.deepEqual(asAdmin.result, { cv: "passed", interview: "pending", outcome: "inProgress", acceptedDepartment: null });
  });

  it("keeps notes out of the list, and decisions scoped there too", async () => {
    await put("tech-manager", techMarcom, "cv", "tech", { note: "Strong portfolio." });
    const row = (await list("tech-manager")).json().items.find((i) => i.id === techMarcom);
    assert.equal(JSON.stringify(row).includes("Strong portfolio"), false);
    assert.deepEqual(row.decisions.map((d) => d.department), ["tech"]);
    assert.equal(row.result, undefined);
  });
});
