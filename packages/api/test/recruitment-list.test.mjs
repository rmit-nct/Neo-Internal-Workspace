// T1: the applicant list endpoint and its role filter (FR-28, FR-29, BR-17).
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { as, cleanup, createApplication, openSemester, request } from "./helpers.mjs";

const list = (who) => request("GET", "/staff/applications", null, who ? as(who) : {});
const ids = (r) => r.json().items.map((x) => x.id);

describe("GET /staff/applications", () => {
  let techOnly, hrThenTech, hrOnly, marcomBoth;

  before(async () => {
    await openSemester();
    // Created in this order, so newest first is the reverse.
    techOnly = await createApplication({ choice1: "technology" });
    hrThenTech = await createApplication({ choice1: "hr", choice2: "technology" });
    hrOnly = await createApplication({ choice1: "hr" });
    marcomBoth = await createApplication({
      choice1: "contentWriter",
      choice2: "graphicDesigner",
      portfolioUrl: "https://example.org/portfolio",
    });
  });
  after(cleanup);

  it("needs a staff sign-in", async () => {
    assert.equal((await list()).statusCode, 401);
  });

  it("is closed to members", async () => {
    assert.equal((await list("tech-member")).statusCode, 403);
  });

  it("gives Admin every application, newest first", async () => {
    const r = await list("admin");
    assert.equal(r.statusCode, 200);
    assert.deepEqual(ids(r), [marcomBoth.id, hrOnly.id, hrThenTech.id, techOnly.id]);
    assert.equal(r.json().total, 4);
  });

  it("gives the Tech manager the applicants who chose Tech first or second", async () => {
    assert.deepEqual(ids(await list("tech-manager")), [hrThenTech.id, techOnly.id]);
  });

  it("gives the HR manager the applicants who chose HR first or second", async () => {
    assert.deepEqual(ids(await list("hr-manager")), [hrOnly.id, hrThenTech.id]);
  });

  it("counts two Marcom positions as one Marcom applicant", async () => {
    assert.deepEqual(ids(await list("marcom-manager")), [marcomBoth.id]);
  });

  it("returns only the table's columns", async () => {
    const [item] = (await list("admin")).json().items;
    assert.deepEqual(Object.keys(item).sort(), [
      "choice1",
      "choice2",
      "cvBytes",
      "cvName",
      "decisions",
      "email",
      "fullName",
      "id",
      "interviewDepartments",
      "major",
      "result",
      "school",
      "semester",
      "status",
      "submittedAt",
    ]);
    assert.ok(item.cvBytes > 0);
    assert.equal(item.choice1, "contentWriter");
    assert.equal(item.choice2, "graphicDesigner");
    assert.equal(item.semester, "2");
    assert.equal(item.status, "Pending review");
  });

  it("never leaks the private fields or the CV bytes", async () => {
    const r = await list("admin");
    assert.equal(r.statusCode, 200);
    const body = r.body;
    for (const secret of ["0900000000", "2006-03-14", "Build a club registration form", "%PDF"])
      assert.ok(!body.includes(secret), "list leaked: " + secret);
  });

  it("leaves the single-record routes as they were", async () => {
    const detail = (who, a) => request("GET", "/staff/applications/" + a.id, null, as(who));
    assert.equal((await detail("tech-manager", hrThenTech)).statusCode, 200);
    assert.equal((await detail("hr-manager", techOnly)).statusCode, 404);
    assert.equal((await detail("tech-member", techOnly)).statusCode, 403);
    assert.equal((await detail("admin", marcomBoth)).statusCode, 200);
  });
});
