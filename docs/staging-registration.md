# Phase 1 staging

> Historical runbook for the deleted registration-staging branch at `d605405`. Its branch, root startup command and fixture description are obsolete. Use the [README](../README.md) for current setup and [Architecture](ARCHITECTURE.md) for the live applicant desk. Do not follow this runbook to deploy or provision accounts.

The registration form is at `/apply`. Staff sign in at `/staff` to view the semester or open a saved application by ID. Admin can change registration dates and open or close registration. The original `/admin/applicants` page still uses the frontend team's fixtures.

## Run locally

Use Node 24. From the repository root, install the frontend dependencies with Bun, then install the API dependencies with `npm ci --prefix packages/api --workspaces=false`. Alternatively install just the frontend from its directory with `npm install --workspaces=false --package-lock=false`. From the repository root run `node packages/api/server.mjs`; open `http://localhost:3000/apply`. Express serves the API and forwards frontend requests to Next.js on the same port.

Local runs use an embedded PostgreSQL-compatible database under `.niw-local/demo`. Each simulated six-digit email is written to a file named for the synthetic student address with the extension `.mail`. Seeded login details are in `.niw-local/demo/test-accounts.txt`. Keep this entire directory private. To run the acceptance test, stop the local server and run `node packages/api/verify.mjs` from the root. The script prints a fresh application ID and retains the application and its private PDF. Restart the server to inspect the record.

## Deploy to club staging

1. Publish branch `phase1/registration-staging` to the team's repository. Give the Render GitHub integration access to this specific private repo.
2. Create a dedicated Supabase staging project. Use the server-side Postgres connection string with TLS and certificate verification. The API creates its tables in the private `niw_private` schema on first start. Keep this schema outside the Supabase Data API's exposed schemas.
3. Configure a verified sender/domain in Resend. Create a sending-only API key for that domain.
4. In Render, create a Blueprint from the team repo and select `phase1/registration-staging` as the source branch. The Blueprint reads `render.yaml`. Set `DATABASE_URL`, `RESEND_API_KEY` and `MAIL_FROM` in the dashboard. Render generates `APP_SECRET`. Treat this as a persistent secret. Rotation changes all test account passwords and invalidates outstanding codes.
5. Open the deployed `/api/phase1/health`, then `/apply`. Use a consenting student's RMIT inbox, a synthetic profile and a sample PDF. Request the code, check the inbox, submit the form, and record the ID from the confirmation page. Production requires a mail provider.
6. To get a seeded staging password, set the **staging** APP_SECRET in a private local process and run `node packages/api/staff-password.mjs tech-manager`. Supported account names are `admin`, `tech-manager`, `hr-manager`, `marcom-manager` and the corresponding three `-member` accounts. Share each test login privately with its tester. Use separate browser profiles to switch Basic Auth identities.
7. Open `/staff` with Admin and look up the ID. Verify both selected departments can fetch the CV, a third department cannot, and the member sees only semester information. The staff API serves CV bytes after each role check. Record the staging URL and live sample ID in the tracker.

## Recruitment handoff

Use `GET /api/phase1/staff/applications/{id}` with the signed-in staff account. The JSON includes the semester, verified timestamp, normalized student email and application fields. Choice values match the recruitment mock's position keys. The private PDF is at the same endpoint with `/cv` appended. The local test ID belongs to the local database. A deployed environment has its own records.
