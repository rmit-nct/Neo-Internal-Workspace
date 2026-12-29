import assert from "node:assert/strict";
import { sessionAllowed } from "./auth.mjs";

// Exhaust the truth table over eligibility and the relevant timestamp boundaries.
const now = Date.UTC(2030,0,1);
const deadline = 72 * 3600000;
let checked = 0;
for (const active of [false,true]) for (const exists of [false,true]) {
  for (const age of [-1,0,1,deadline-1,deadline,deadline+1]) {
    for (const end of [null,now-1,now,now+1]) {
      const expected = active && exists && age >= 0 && age < deadline && (end === null || end > now);
      assert.equal(sessionAllowed(active,exists,now-age,now,end),expected,
        JSON.stringify({active,exists,age,end}));
      checked++;
    }
  }
}
console.log(checked + " access-decision combinations passed.");
