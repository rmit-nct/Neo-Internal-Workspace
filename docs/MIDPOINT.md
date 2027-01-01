# Midpoint staging

The demo covers registration, recruitment review and a current member’s semester fee on one HTTPS origin. The local integration branch is `integration/midpoint`. Harry’s session, registration and private CV contracts remain authoritative. Khang owns review decisions and settings, Giáp owns the semester roster and Minh owns fee issuance and settlement.

## Schema and data

Use the existing migration runner once per release. It checks the complete ledger prefix and checksums before applying changes in a transaction. The development project’s expected starting ledger is 001–004. Verify it directly before an approved rollout. A developer database with a different fee ledger needs its own data reconciliation. Stop on divergence and retain its history.

| Migration | Purpose |
| --- | --- |
| 001–004 | Original registration, identity, Auth binding and registration controls, unchanged |
| 006–009 | Review decisions, semester settings, interview slots and email templates |
| 010 | Semester roster |
| 011–013 | Fee records, reference series and counters, SePay event ledger |
| 014 | Each issued fee references its member’s semester roster entry |

005 is intentionally unused. Khang’s existing numbering is preserved. Minh’s fee files 004/005/006 map to 011/012/013. Keep any issued references and payment history intact. Removing a roster entry with an issued fee returns 409.

Admin Settings changes the shared current semester. The public landing, registration form and submission gate use `niw_private.registration_window`. Changing a date in Settings resets that edge to the Vietnam calendar-day boundary. Editing another setting retains the precise timestamp. A signed-in reviewer’s application scope also governs the private CV. The member fee endpoint takes the user UUID from the authenticated NIW session. A sandbox receipt and the paid transition commit atomically.

## Before deploying

1. Obtain lead approval for publishing the reviewed SHA and for the isolated database migration. Confirm the exact NIW Development project and a recoverable backup. Run from an approved operator checkout with target credentials. Use a schema owner for `node packages/api/migrate.mjs`. Verify the ledger through 014. Give the separate runtime role the required private table/view grants and read access to the session columns listed in the README.
2. Select the reviewed SHA of `integration/midpoint` on Render. The blueprint configures one Docker web service, manual deployments and the health endpoint. Keep one instance while rate limits use process memory. Verify outbound access for build-time fonts, sandbox SMTP and Auth. The blueprint uses port 2525 for applicant mail because Render Free blocks outbound 587. Verify actual STARTTLS delivery during rehearsal. [Render Free limitations](https://render.com/docs/free#other-limitations)
3. Configure the variables below in Render. Use the approved HTTPS hostname in Turnstile, confirm the widget’s registration action and rebuild when the public site key changes. Check that the image starts and `/api/phase1/health` returns 200 before rehearsal.
4. Prepare the synthetic identities and semester fixture below. Complete the three live journeys on the staging hostname with Mailtrap and the approved SePay **Test Mode** account. Confirm actual webhook delivery and the database receipt before marking provider acceptance complete.

| Configuration | Values to supply |
| --- | --- |
| Runtime | `NODE_ENV=production` (Docker), Render-assigned `PORT`, `NIW_ENV=staging`, public HTTPS `APP_URL`, stable secret `APP_SECRET` (32+ characters) |
| Database and member OTP | `DATABASE_URL` for NIW Development with TLS, matching `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Keep automatic signup disabled. Supabase member OTP has its own sandbox SMTP and numeric code template. |
| Applicant OTP | `APPLICANT_MAIL_PROVIDER=mailtrap`, `MAIL_FROM`, `MAILTRAP_SMTP_HOST=sandbox.smtp.mailtrap.io`, `MAILTRAP_SMTP_PORT=2525` with STARTTLS, sandbox `MAILTRAP_SMTP_USER` and `MAILTRAP_SMTP_PASS` |
| Bot verification | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` as a Docker build argument, `TURNSTILE_SECRET_KEY` at runtime only |
| Sandbox settlement | Blueprint defaults to `SEPAY_TEST_MODE=0`. After verifying the Test Mode destination, set it to `1`. Supply `SEPAY_TEST_BANK_BIN`, parent `SEPAY_TEST_ACCOUNT`, dedicated `SBSEPAY…` receiving `SEPAY_TEST_VA`, optionally `SEPAY_TEST_ACCOUNT_NAME`, and private `SEPAY_WEBHOOK_KEY` (32+ characters). The pinned Auth project and TLS database project must agree. |
| Deferred services | Leave `CRON_SECRET`, `RESEND_API_KEY` and local-only `NIW_FEE_DEMO` unset. Production Resend and scheduled result emails are outside this rehearsal. |

## Synthetic rehearsal data

- Use the already provisioned synthetic member. Confirm its active NIW UUID, verified RMIT email, provider subject and department. Prepare a synthetic reviewer for the applicant’s department and a reviewer from a different department for the denial check.
- Select one current semester and set its registration dates in Settings. Through the roster UI, add the existing member to that semester with the same email and department. Check the roster row refers to the existing NIW UUID.
- During approved seed preparation, call `configureFeeReferenceSeries(tx, { semesterId, semesterCode })` then `ensureMemberFee(tx, { userId, semesterId })` from `packages/api/member-fee.mjs` in one `withTransaction` callback. Use the approved A/B/C term code, current semester ID and verified synthetic **NIW** UUID. Both operations are retry-safe. Check that the returned row is unpaid, for 150,000 VND. If it is already paid, use another approved synthetic roster entry. Preserve the previous receipt.
- Open the landing CTA, complete real Turnstile, obtain applicant OTP from Mailtrap, submit a synthetic PDF and record the confirmation. The owning manager should see the same application and CV and save a decision. The unrelated manager should be denied.
- Sign in as the member, confirm the unpaid banner and QR, and simulate the matching transfer in SePay Test Mode. After separate approval configure its HTTPS POST destination at `/api/phase1/webhooks/sepay/member-fee` with API-key authentication. Match bank, parent account, receiving VA, exact reference, inbound direction and amount. Confirm one matched receipt, one paid fee, and paid status after UI refresh and reload.

A complete interview round, result-email scheduling, automatic accepted-applicant provisioning, Tech workflows and real payments remain outside the midpoint demonstration.

For a local production-build rehearsal with PGlite, set `NIW_USE_BUILD=1`, `NODE_ENV=development` and `NIW_ENV=development` explicitly before startup. Local financial fixtures require `NIW_FEE_DEMO=1` for webhook settlement. Hosted Docker uses the distinct staging configuration above.
