---
name: verify-niw-session
description: Check NIW's protected request admission whenever sessionAllowed, the auth.sessions lookup, or authentication middleware changes.
---

An expired or revoked provider session, or a deactivated NIW identity, must never authorize a protected request. A mistaken grant can disclose applicant records and CVs.

From the repository root run `node packages/api/check-session.mjs` with Node 24 (verified on 24.18.0). It executes the real sessionAllowed predicate over 96 combinations of active/inactive, session present/missing, six original-session ages including both sides of the exact 72-hour deadline, and four provider-end conditions. A mismatch prints the inputs and exits nonzero. Then run `npm --prefix packages/api test` for the HTTP and SQL integration.

Coverage was checked at `9d707f40f7f3fa64a2805f6f726cd06edff61c63`. In packages/api/auth.mjs, identity reads app_user and auth.sessions, then calls sessionAllowed. currentTokens requires a refresh to retain the subject and session ID. Staff and CV routes pass through this decision. When these paths change, compare the SQL projections, timestamp units, caller and route mounting to the checker. Advance the recorded commit only after confirming the mapping still holds.

This finite check assumes authentic provider input, a trusted clock, and an accurate database snapshot at admission. It covers the decision for those inputs. It does not verify network calls, database isolation, cookie transport, or revocation during an already admitted request. Test those boundaries independently. To validate the check itself, copy auth.mjs and check-session.mjs to a temporary directory, remove one conjunct from the copied predicate and rerun the copied checker. Restore the original and confirm it passes. For example, ignoring the active flag admits an inactive account with a current session. If a new failure appears, trace its inputs back to identity before changing either the invariant or implementation.
