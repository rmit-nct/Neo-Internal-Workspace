// Interview decisions: eligibility, notes, the accepted department (tracker: "Complete interview decisions").
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { as, cleanup, createApplication, openSemester, request } from "./helpers.mjs";

const json = { "content-type": "application/json" };
const put = (who, id, round, department, body) =>
  request("PUT", `/staff/applications/${id}/decisions/${round}/${department}`, JSON.stringify(body), { ...as(who), ...json });
const detail = (who, id) => request("GET", `/staff/applications/${id}`, null, as(who));

/** Both chosen departments approve the CV (Tech first choice, HR second), so both interview. */
async function bothApproveCv(first, second) {
  const { id } = await createApplication({ choice1: first.position, choice2: second.position });
  assert.equal((await put(first.manager, id, "cv", first.dept, { status: "approved" })).statusCode, 200);
  assert.equal((await put(second.manager, id, "cv", second.dept, { status: "approved" })).statusCode, 200);
  return id;
}
const tech = { position: "technology", dept: "tech", manager: "tech-manager" };
const hr = { position: "hr", dept: "hr", manager: "hr-manager" };

describe("interview decisions", () => {
  before(openSemester);
  after(cleanup);

  it("does not open until the CV round has passed", async () => {
    const { id } = await createApplication({ choice1: "technology", choice2: "hr" });
    assert.equal((await put("tech-manager", id, "interview", "tech", { status: "approved" })).statusCode, 409);
    await put("tech-manager", id, "cv", "tech", { status: "approved" }); // HR still undecided
    assert.equal((await put("tech-manager", id, "interview", "tech", { status: "approved" })).statusCode, 409);
  });

  it("is held only by the departments that approved the CV", async () => {
    const { id } = await createApplication({ choice1: "technology", choice2: "hr" });
    await put("tech-manager", id, "cv", "tech", { status: "approved" });
    await put("hr-manager", id, "cv", "hr", { status: "rejected" });
    assert.equal((await put("tech-manager", id, "interview", "tech", { status: "approved" })).statusCode, 200);
    assert.equal((await put("hr-manager", id, "interview", "hr", { status: "approved" })).statusCode, 409);
    assert.deepEqual((await detail("tech-manager", id)).json().interviewDepartments, ["tech"]);
    assert.deepEqual((await detail("hr-manager", id)).json().interviewDepartments, []);
  });

  it("saves notes on their own, before any decision", async () => {
    const id = await bothApproveCv(tech, hr);
    const r = await put("tech-manager", id, "interview", "tech", { note: "Good teamwork. Ask about the project." });
    assert.equal(r.statusCode, 200);
    const row = r.json().decisions.find((d) => d.round === "interview");
    assert.equal(row.status, null);
    assert.equal(row.note, "Good teamwork. Ask about the project.");
    // A later decision keeps the note.
    await put("tech-manager", id, "interview", "tech", { status: "approved" });
    const again = (await detail("tech-manager", id)).json().decisions.find((d) => d.round === "interview");
    assert.deepEqual([again.status, again.note], ["approved", "Good teamwork. Ask about the project."]);
  });

  it("keeps each department's interview notes private from the other manager", async () => {
    const id = await bothApproveCv(tech, hr);
    await put("tech-manager", id, "interview", "tech", { note: "TECH-ONLY-NOTE" });
    await put("hr-manager", id, "interview", "hr", { note: "HR-ONLY-NOTE" });
    const asHr = JSON.stringify((await detail("hr-manager", id)).json());
    assert.ok(asHr.includes("HR-ONLY-NOTE"));
    assert.equal(asHr.includes("TECH-ONLY-NOTE"), false);
    const asAdmin = JSON.stringify((await detail("admin", id)).json());
    assert.ok(asAdmin.includes("TECH-ONLY-NOTE") && asAdmin.includes("HR-ONLY-NOTE"));
  });

  it("accepts into the 1st choice when both approve", async () => {
    const id = await bothApproveCv(tech, hr); // Tech is the 1st choice
    await put("hr-manager", id, "interview", "hr", { status: "approved" });
    let result = (await detail("admin", id)).json().result;
    assert.equal(result.outcome, "inProgress"); // Tech has not decided
    await put("tech-manager", id, "interview", "tech", { status: "approved" });
    result = (await detail("admin", id)).json().result;
    assert.deepEqual([result.outcome, result.acceptedDepartment], ["accepted", "tech"]);
  });

  it("accepts into the one approving department", async () => {
    const id = await bothApproveCv(tech, hr);
    await put("tech-manager", id, "interview", "tech", { status: "rejected" });
    await put("hr-manager", id, "interview", "hr", { status: "approved" });
    const result = (await detail("admin", id)).json().result;
    assert.deepEqual([result.outcome, result.acceptedDepartment], ["accepted", "hr"]);
  });

  it("rejects when no department approves", async () => {
    const id = await bothApproveCv(tech, hr);
    await put("tech-manager", id, "interview", "tech", { status: "rejected" });
    await put("hr-manager", id, "interview", "hr", { status: "rejected" });
    assert.equal((await detail("admin", id)).json().result.outcome, "rejected");
  });

  it("keeps the person who decided when someone else only edits the note", async () => {
    const id = await bothApproveCv(tech, hr);
    await put("tech-manager", id, "interview", "tech", { status: "approved" });
    await put("admin", id, "interview", "tech", { note: "Added by Admin." });
    const row = (await detail("admin", id)).json().decisions.find((d) => d.round === "interview" && d.department === "tech");
    assert.deepEqual([row.status, row.decidedByRole, row.note], ["approved", "manager", "Added by Admin."]);
  });

  it("closes the CV round once an interview decision exists", async () => {
    const id = await bothApproveCv(tech, hr);
    await put("tech-manager", id, "interview", "tech", { status: "approved" });
    assert.equal((await put("tech-manager", id, "cv", "tech", { status: "rejected" })).statusCode, 409);
  });
});
