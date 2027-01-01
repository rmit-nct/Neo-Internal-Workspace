import { after, before, it } from "node:test";
import assert from "node:assert/strict";
import { as, cleanup, fixture, request } from "./helpers.mjs";
import { repoName } from "../github-activity.mjs";

after(cleanup);
const json = (who, method, path, body) =>
  request(method, "/staff" + path, body && JSON.stringify(body), { ...as(who), "content-type": "application/json" });
const get = async (who, path) => (await json(who, "GET", path)).json();
const ids = {};
let project;

before(async () => {
  const add = (fullName, email, dept) => json("admin", "POST", "/members", { fullName, email, dept });
  await add("Lê Dũng", fixture.users["tech-member"].email, "tech");
  await add("Nguyễn Minh An", "s1000001@rmit.edu.vn", "tech");
  await add("Trần Chi", "s1000002@rmit.edu.vn", "hr");
  for (const m of (await get("admin", "/members")).items) ids[m.fullName.split(" ").at(-1)] = m.id;
});
const draft = (extra) => ({ name: "Workspace", leadId: ids.An, memberIds: [], ...extra });

it("only a Tech Manager creates or edits projects", async () => {
  assert.equal((await request("GET", "/staff/projects")).statusCode, 401);
  for (const who of ["admin", "hr-manager", "tech-member"])
    assert.equal((await json(who, "POST", "/projects", draft())).statusCode, 403);
});

it("creates a project, with the lead always in the team", async () => {
  const r = await json("tech-manager", "POST", "/projects", draft({
    repo: "https://github.com/rmit-nct/Neo-Internal-Workspace.git",
    links: [{ kind: "meeting", label: "Weekly", url: "https://meet.example/abc" }],
  }));
  assert.equal(r.statusCode, 201);
  project = "/projects/" + r.json().id;
  const p = await get("tech-manager", project);
  assert.equal(p.repo, "rmit-nct/Neo-Internal-Workspace");
  assert.equal(p.status, "planning");
  assert.deepEqual(p.members.map((m) => m.fullName), ["Nguyễn Minh An"]);
  const [item] = (await get("tech-manager", "/projects")).items;
  assert.deepEqual([item.leadName, item.memberCount], ["Nguyễn Minh An", 1]);
});

it("refuses bad fields and people outside the Tech roster", async () => {
  for (const extra of [
    { name: " " }, { status: "x" }, { repo: "https://evil.example/a/b" }, { repo: "../.." }, { leadId: null },
    { memberIds: ["x"] }, { links: [{ kind: "resource", label: "x", url: "javascript:alert(1)" }] },
  ]) assert.equal((await json("tech-manager", "POST", "/projects", draft(extra))).statusCode, 400, JSON.stringify(extra));
  assert.equal((await json("tech-manager", "POST", "/projects", draft({ memberIds: [ids.Chi] }))).statusCode, 409);
  assert.equal((await get("tech-manager", "/projects")).items.length, 1);
});

it("shows a project to its members only", async () => {
  assert.deepEqual((await get("tech-member", "/projects")).items, []);
  for (const path of [project, project + "/github"])
    assert.equal((await json("tech-member", "GET", path)).statusCode, 404);
  assert.equal((await json("tech-manager", "PATCH", project, { memberIds: [ids.Dũng] })).statusCode, 200);
  assert.equal((await get("tech-member", "/projects")).items.length, 1);
  assert.equal((await get("tech-member", project)).members.length, 2);
  assert.equal((await json("tech-member", "PATCH", project, { name: "Mine" })).statusCode, 403);
  assert.equal((await json("hr-manager", "GET", project)).statusCode, 404);
});

it("changes only the fields that were sent, including the lead", async () => {
  await json("tech-manager", "PATCH", project, { status: "active" });
  await json("tech-manager", "PATCH", project, { leadId: ids.Dũng, memberIds: [] });
  const p = await get("tech-manager", project);
  assert.deepEqual([p.name, p.status, p.links.length, p.leadId], ["Workspace", "active", 1, ids.Dũng]);
  assert.deepEqual(p.members.map((m) => m.fullName), ["Lê Dũng"]);
});

it("keeps the lead on the roster, and drops other members with it", async () => {
  await json("tech-manager", "PATCH", project, { memberIds: [ids.An] });
  assert.equal((await json("admin", "DELETE", "/members/" + ids.Dũng)).statusCode, 409);
  assert.equal((await json("admin", "DELETE", "/members/" + ids.An)).statusCode, 204);
  assert.deepEqual((await get("tech-manager", project)).members.map((m) => m.fullName), ["Lê Dũng"]);
});

it("reads GitHub activity across branches, once, and reports GitHub problems", async (t) => {
  const real = globalThis.fetch;
  t.after(() => { globalThis.fetch = real; });
  const calls = [];
  const commit = (sha, date) => ({ sha, html_url: "https://github.com/c/" + sha, author: null,
    commit: { message: sha + " title\n\nbody", author: { name: "An" }, committer: { date } } });
  globalThis.fetch = async (url, options) => {
    if (new URL(url).hostname !== "api.github.com") return real(url, options);
    calls.push(String(url));
    if (url.includes("/repos/gone/")) return Response.json({}, { status: 404 });
    if (url.includes("/repos/busy/")) return Response.json({}, { status: 403, headers: { "x-ratelimit-remaining": "0" } });
    if (url.includes("/repos/new/"))
      return url.includes("/pulls") ? Response.json([]) : Response.json({ message: "Git Repository is empty." }, { status: 409 });
    if (url.includes("/repos/moved/") && url.includes("sha=main")) return Response.json({}, { status: 404 });
    if (url.includes("/activity")) return Response.json([
      { ref: "refs/heads/old", activity_type: "branch_deletion" },
      { ref: "refs/heads/feature/a", activity_type: "push" }, { ref: "refs/heads/old", activity_type: "push" },
      { ref: "refs/heads/main", activity_type: "push" }]);
    if (url.includes("/pulls")) return Response.json([{ number: 3, title: "Add", user: { login: "an" }, state: "closed",
      merged_at: "2026-12-02T00:00:00Z", updated_at: "2026-12-02T00:00:00Z", html_url: "https://github.com/p/3" }]);
    return Response.json(url.includes("feature%2Fa")
      ? [commit("new", "2026-12-03T00:00:00Z"), commit("base", "2026-12-01T00:00:00Z")]
      : [commit("base", "2026-12-01T00:00:00Z")]);
  };
  const activity = await get("tech-manager", project + "/github");
  assert.equal(activity.status, "ready");
  assert.deepEqual(activity.commits.map((c) => [c.sha, c.message, c.branch]),
    [["new", "new title", "feature/a"], ["base", "base title", "feature/a"]]);
  assert.equal(activity.pulls[0].state, "merged");
  const before = calls.length;
  await get("tech-manager", project + "/github");
  assert.equal(calls.length, before); // from the cache

  for (const [repo, status] of [["gone/repo", "notFound"], ["busy/repo", "rateLimited"]]) {
    await json("tech-manager", "PATCH", project, { repo });
    assert.equal((await get("tech-manager", project + "/github")).status, status);
  }
  // A repository without commits is not a problem, and one missing branch does not hide the others.
  for (const [repo, shas] of [["new/repo", []], ["moved/repo", ["new", "base"]]]) {
    await json("tech-manager", "PATCH", project, { repo });
    const { status, commits } = await get("tech-manager", project + "/github");
    assert.deepEqual([status, commits.map((c) => c.sha)], ["ready", shas]);
  }
  await json("tech-manager", "PATCH", project, { repo: "" });
  assert.equal((await json("tech-manager", "GET", project + "/github")).statusCode, 404);
});

it("understands repository names and links", () => {
  assert.equal(repoName("https://github.com/a/b.js/"), "a/b.js");
  assert.equal(repoName("a/b"), "a/b");
  for (const bad of ["a", "a/..", "a/b/c", "https://gitlab.com/a/b", "a/b?x=1"]) assert.equal(repoName(bad), null);
});
