import { after, it } from "node:test";
import assert from "node:assert/strict";
import { as, cleanup, fixture, request } from "./helpers.mjs";

after(cleanup);
const csv = (who, path, lines) =>
  request("POST", "/staff/members/import" + path, ["full_name,email,department", ...lines].join("\n"),
    { ...as(who), "content-type": "text/csv" });
const json = (who, method, path, body) =>
  request(method, "/staff/members" + path, JSON.stringify(body), { ...as(who), "content-type": "application/json" });
const list = async (who) => (await request("GET", "/staff/members", null, as(who))).json().items;
const AN = "Nguyễn Minh An,s1000001@rmit.edu.vn,tech";

it("needs sign-in and a manager or Admin", async () => {
  assert.equal((await request("GET", "/staff/members")).statusCode, 401);
  assert.equal((await request("GET", "/staff/members", null, as("tech-member"))).statusCode, 403);
  assert.equal((await csv("tech-member", "", [AN])).statusCode, 403);
});

it("previews without saving", async () => {
  const r = await csv("tech-manager", "/preview", [
    AN, "Bình,wrong@gmail.com,tech", "Chi,s1000002@rmit.edu.vn,hr", "An again,S1000001@rmit.edu.vn,tech"]);
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json().rows.map((x) => x.error), [null, "email", "scope", "duplicate"]);
  assert.deepEqual(await list("admin"), []);
});

it("saves all rows or none, and repeats safely", async () => {
  assert.equal((await csv("admin", "", [AN, "Bad,x,tech"])).statusCode, 409);
  assert.deepEqual(await list("admin"), []);
  const good = [AN, '"Trần, Chi",s1000002@rmit.edu.vn,hr'];
  assert.equal((await csv("admin", "", good)).json().added, 2);
  assert.equal((await csv("admin", "", good)).json().added, 0);
  assert.equal((await list("admin")).length, 2);
});

it("shows a manager only their own department", async () => {
  const items = await list("tech-manager");
  assert.deepEqual(items.map((m) => [m.fullName, m.status]), [["Nguyễn Minh An", "pending"]]);
});

it("blocks a manager from changing another department", async () => {
  const chi = (await list("hr-manager"))[0];
  assert.equal((await json("tech-manager", "DELETE", "/" + chi.id)).statusCode, 404);
  assert.equal((await json("hr-manager", "PATCH", "/" + chi.id, { active: true })).statusCode, 409);
  assert.equal((await json("hr-manager", "DELETE", "/" + chi.id)).statusCode, 204);
  assert.deepEqual(await list("hr-manager"), []);
});

it("adds one member, shows their profile and deactivates them", async () => {
  const { email } = fixture.users["tech-member"];
  const body = { fullName: "Lê Dũng", email, dept: "tech" };
  assert.equal((await json("tech-manager", "POST", "", body)).statusCode, 201);
  assert.equal((await json("tech-manager", "POST", "", body)).statusCode, 409);
  const me = await request("GET", "/staff/members/me", null, as("tech-member"));
  assert.equal(me.json().fullName, "Lê Dũng");
  assert.equal((await json("tech-manager", "PATCH", "/" + me.json().id, { active: false })).statusCode, 200);
  assert.equal((await request("GET", "/staff/members/me", null, as("tech-member"))).statusCode, 401);
});

it("stores Vietnamese names in one Unicode form", async () => {
  const decomposed = "Nguye\u0302\u0303n Va\u0306n Ba";
  const r = await csv("admin", "/preview", [decomposed + ",s1000009@rmit.edu.vn,tech"]);
  assert.equal(r.json().rows[0].fullName, decomposed.normalize("NFC"));
});
