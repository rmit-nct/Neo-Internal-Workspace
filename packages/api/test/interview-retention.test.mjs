// Deleting rejected applicants also deletes their interview bookings, and only theirs.
import { after, before, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "./helpers.mjs";
import { call, decide, release, sql } from "./admin-desk.mjs";
import { addSlot, book, preparePeople, schedule } from "./interview-desk.mjs";

const remove = (expected) => call("POST", "/staff/retention/delete-rejected", "admin", { expected });
const bookings = async () => (await schedule()).slots.map((s) => [s.booking?.name ?? null, s.note]);
let people;

before(async () => {
  people = await preparePeople();
  await book(people.tech, await addSlot("09:00"));
  await book(people.both, await addSlot("10:00"));
  await book(people.marcom, await addSlot("11:00"));
  await sql("UPDATE niw_private.interview_slot SET note='A note about this person'");
});
after(cleanup);

it("deletes nothing, bookings included, while the round is open", async () => {
  const earlier = await bookings();
  assert.equal((await remove(1)).statusCode, 409);
  assert.deepEqual(await bookings(), earlier);
});

it("frees the slots of rejected people, clears the notes there, and keeps the others", async () => {
  await decide(people.tech.id, "interview", "tech", "rejected");
  await decide(people.both.id, "interview", "tech", "approved");
  await decide(people.both.id, "interview", "hr", "rejected");
  await decide(people.marcom.id, "interview", "marcom", "approved");
  await sql("UPDATE niw_private.semester SET interview_result_at=now() - interval '1 minute' WHERE is_current");
  assert.equal((await release("interview")).sent, 3);

  const earlier = await bookings();
  assert.equal((await remove(1)).statusCode, 409); // another number than Admin confirmed
  assert.deepEqual(await bookings(), earlier);

  assert.deepEqual((await remove(2)).json(), { deleted: 2 });
  assert.deepEqual(await bookings(), [
    [null, null],
    ["Demo Both", "A note about this person"],
    ["Demo Marcom", "A note about this person"],
  ]);
  const left = await sql("SELECT application_id FROM niw_private.interview_booking");
  assert.ok(left.length === 2 && !left.some((b) => b.application_id === people.tech.id));
});
