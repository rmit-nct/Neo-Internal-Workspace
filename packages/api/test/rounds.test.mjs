import assert from "node:assert/strict";
import test from "node:test";
import { chosenDepartments, standing, writableRound } from "../rounds.mjs";

const depts = { technology: "tech", hr: "hr", contentWriter: "marcom", graphicDesigner: "marcom" };
const d = (round, department, status) => ({ round, department, status });

test("chosenDepartments keeps the choice order and counts two positions of one department once", () => {
  assert.deepEqual(chosenDepartments({ choice1: "hr", choice2: "technology" }, depts), ["hr", "tech"]);
  assert.deepEqual(chosenDepartments({ choice1: "contentWriter", choice2: "graphicDesigner" }, depts), ["marcom"]);
  assert.deepEqual(chosenDepartments({ choice1: "technology", choice2: "" }, depts), ["tech"]);
  assert.deepEqual(chosenDepartments({ choice1: "nonsense" }, depts), []);
});

test("CV round waits for every chosen department", () => {
  const s = standing(["tech", "marcom"], [d("cv", "tech", "approved")]);
  assert.equal(s.cv.state, "pending");
  assert.deepEqual(s.cv.pending, ["marcom"]);
  assert.equal(s.interview.state, "notStarted");
});

test("either approval passes the CV round, and only approving departments interview", () => {
  const s = standing(["tech", "marcom"], [d("cv", "tech", "rejected"), d("cv", "marcom", "approved")]);
  assert.equal(s.cv.state, "passed");
  assert.deepEqual(s.interview.departments, ["marcom"]);
});

test("two rejections end the application", () => {
  const s = standing(["tech", "hr"], [d("cv", "tech", "rejected"), d("cv", "hr", "rejected")]);
  assert.equal(s.cv.state, "rejected");
  assert.equal(s.result, "rejected");
});

test("interview with one approval accepts into that department", () => {
  const s = standing(["hr", "tech"], [
    d("cv", "hr", "approved"), d("cv", "tech", "approved"),
    d("interview", "hr", "rejected"), d("interview", "tech", "approved"),
  ]);
  assert.equal(s.result, "accepted");
  assert.equal(s.acceptedDepartment, "tech");
});

test("interview with two approvals accepts into the 1st choice", () => {
  const s = standing(["hr", "tech"], [
    d("cv", "tech", "approved"), d("cv", "hr", "approved"),
    d("interview", "tech", "approved"), d("interview", "hr", "approved"),
  ]);
  assert.equal(s.acceptedDepartment, "hr");
});

test("interview with no approval rejects; an undecided department keeps it in progress", () => {
  const base = [d("cv", "hr", "approved"), d("cv", "tech", "approved")];
  assert.equal(standing(["hr", "tech"], [...base, d("interview", "hr", "rejected"), d("interview", "tech", "rejected")]).result, "rejected");
  const open = standing(["hr", "tech"], [...base, d("interview", "hr", "approved")]);
  assert.equal(open.result, "inProgress");
  assert.equal(open.acceptedDepartment, null);
});

test("a note-only row (no status) is still pending", () => {
  assert.equal(standing(["tech"], [d("cv", "tech", null)]).cv.state, "pending");
});

test("writableRound: CV for chosen departments, interview only for CV approvers", () => {
  const s = standing(["tech", "marcom"], [d("cv", "tech", "approved"), d("cv", "marcom", "rejected")]);
  assert.equal(writableRound(s, "cv", "marcom"), true);
  assert.equal(writableRound(s, "cv", "hr"), false);
  assert.equal(writableRound(s, "interview", "tech"), true);
  assert.equal(writableRound(s, "interview", "marcom"), false);
  assert.equal(writableRound(standing(["tech"], []), "interview", "tech"), false);
});
