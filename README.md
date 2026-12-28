# NCT Internal Workspace

NIW brings recruitment, membership, semester fees and Tech projects into one application for NEO Culture Tech. Develop Phase 1 in this standalone repository. Integration with rmit-nct/hub comes later.

## Start here

Read [Phase 1 requirements](docs/REQUIREMENTS.md), [architecture and shared contracts](docs/ARCHITECTURE.md) and [assistant instructions](AGENTS.md). The latest approved NIW_progress.xlsx assigns work. The [design rules](docs/DESIGN.md) and [theme tokens](docs/THEME.md) govern the UI.

| Path | Purpose |
| --- | --- |
| `packages/frontend` | Next.js App Router, TypeScript, React, Tailwind, Radix/shadcn, Phosphor, next-intl, next-themes, Zod and PDF preview. Routes in `src/app`, recruitment in `src/features`, common UI in `src/shared`. |
| `packages/api` | Express, pg/PGlite, Multer, rate limiting and PDF validation. Server, versioned migrations, local fixtures, recruitment routes and Node tests. |
| `docs` | Requirements, architecture, design, theme checks and historical staging notes. |
| Root | Bun workspace and lockfile, Turbo tasks, existing Dockerfile and Render blueprint. |

## Local setup (PowerShell)

Use Node.js 24 and Bun 1.4.5 on PATH. Run these commands from the repository root with network access for packages and the build-time Google font.

```powershell
bun install --frozen-lockfile
if (!(Test-Path .env)) { Copy-Item .env.example .env }
bun run db:migrate
bun run db:seed:dev
bun run dev
```

With DATABASE_URL blank, the app uses embedded PGlite. For an existing local database, set NIW_LOCAL_DIR to the **existing directory containing pg/** before migrating. Stop the local server while migrating or seeding PGlite. The optional development seed supplies a sample semester on an empty database. Re-running it preserves existing settings. The ignored local directory contains the database, signing key, and simulated applicant mail.

Open [registration](http://localhost:3000/apply) or [the applicant desk](http://localhost:3000/admin/applicants). Express serves both Next and the API. Stop with Ctrl+C. To verify a built version locally:

```powershell
bun run build
bun run typecheck
npm --prefix packages/api test
$env:NIW_USE_BUILD = '1'
bun run start
```

Unset NIW_USE_BUILD to resume frontend hot reload. API edits require a server restart. Tests use disposable local databases by default.

## Database changes and staging

Append numbered SQL files to `packages/api/migrations/`. Keep applied files immutable. The migration command takes a PostgreSQL transaction lock and records filenames and checksums in `niw_private.schema_migration`. It adopts legacy registration tables in place. Pending migrations and ledger entries commit together. Startup checks the ledger. An unconfigured semester closes registration.

For a future approved staging rollout, verify the target and backup, then run the migration as a separate release step using a schema-owning connection. Use a separate runtime role with schema usage, ledger read and required application-table privileges. Keep the private schema outside the Supabase Data API. Choose staging semester settings explicitly. Development fixtures refuse external databases and production mode. The Render blueprint still names the deleted branch.

## Runtime configuration

Root commands read the optional root `.env`. Keep existing shell variables consistent with the file. Use the blank credentials in [.env.example](.env.example) locally.

| Variable | Use |
| --- | --- |
| DATABASE_URL | Blank selects PGlite. Otherwise supplies the PostgreSQL connection for the migration command or server. Required in production. |
| APP_SECRET | Generated locally if blank. Production requires a persistent private value of at least 32 characters. |
| RESEND_API_KEY, MAIL_FROM | Blank locally for simulated mail. Production requires a Resend key and authorized club sender. |
| NODE_ENV, PORT | Production mode requires all four staging values above. Local default binds loopback on port 3000. |
| NIW_LOCAL_DIR, NIW_USE_BUILD | Default local directory is .niw-local/demo relative to launch directory. NIW_USE_BUILD=1 selects the built frontend. |
| API_ONLY, NIW_IN_PROCESS_TEST | API_ONLY=1 skips Next. Leave the test overrides unset during normal development. |
| NIW_CV_LINK_SECONDS, RENDER | Signed CV lifetime defaults to 60 seconds. RENDER=true enables the existing one-hop proxy setting. |

**Task 3 acceptance pending — live applicant email delivery.** Once `RESEND_API_KEY` and an authorized `MAIL_FROM` are configured, request a code from `/apply`, confirm receipt in the applicant inbox and submit a test application with that code. The registration acceptance script verified this flow with the local test inbox.

### Member authentication

Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for the isolated project. Set DATABASE_URL to its PostgreSQL connection string with TLS. Supabase Auth and the private NIW schema must use the same database. Apply NIW migrations with the schema owner before starting. Grant the server schema usage and SELECT on the required columns of auth.sessions (id, user_id, created_at, not_after), alongside its existing NIW privileges. The sign-in service uses the Auth API and direct PostgreSQL and requires no Data API or service-role key.

Disable public signup and anonymous users, enable email Auth, configure the email code template and sandbox SMTP. SMTP secrets belong in Supabase. Provision synthetic users according to the [identity contract](docs/ARCHITECTURE.md). Open /admin/applicants to sign in. For fresh local PGlite, registration is available and member auth requires the isolated provider configuration. Until that exists, `bun run dev` offers a demo sign-in at /admin: choose Admin or a department manager, with no email or code. It works on this computer only and turns itself off when DATABASE_URL, SUPABASE_URL or RESEND_API_KEY is set, or in production (`packages/api/src/config/demo.mjs`). The automated suite uses a test-only provider fixture.

## Branches and responsibilities

| Branch | Owner | GitHub | Allocation |
| --- | --- | --- | --- |
| main | Lead / reviewers | — | Stable integrated releases |
| frontend/admin-pages | Đức Khang | KhangTran13 (Git author) | Landing, settings, review desk, CV/interview decisions, applicant privacy and retention |
| feature/auth-registration | Thịnh (Harry), lead | HarryThinh2007 | Shared foundation, sign-in, registration, email/jobs, responsive PWA, audit, staging and integration |
| feature/member-fee | Hiểu Minh | To confirm | Fees, VietQR/SePay, exceptions, fee administration and accepted-member onboarding |
| feature/tech-workspace | Giáp | To confirm | Roster and reviewed CSV import, projects, workshops, task board and proposals |

## How changes reach the team

1. All feature work starts from Khang’s reviewed code commit `328379d96a0e5ee5658e012fb90cc3aaa95a84f9`. The lead’s first commit above that point contains only Task 0 documentation. The other two new feature branches include that same commit.
2. Khang can review the docs-only diff against his baseline. With his and the lead’s approval, fast-forward his branch to the documentation commit if still at the baseline, or cherry-pick only that commit onto his updated branch. Keep later Harry feature commits out of that update.
3. Fetch origin before work and before review. Use `git pull --ff-only` on your own tracking branch. If histories diverge, inspect and coordinate with the lead. Put one coherent change in each PR, state its base, affected contracts, migrations, verification and limitations, and request review from affected owners.
4. For the first integration, review the baseline and shared docs together against main. The lead approves integration after checks. Subsequent feature PRs target main once it contains that baseline. Bring approved main changes back into each owner branch by a reviewed sync. Obtain approval before merging. Never reset another owner’s branch or force-push.

**Task 1 distribution.** After review and approval, publish Harry’s foundation commit. Owners whose branches are ancestors of that commit can fast-forward to it. For diverged work, review and integrate that exact commit on each owner’s branch. Khang receives the Task 0 docs and Task 1 foundation together. Run migrations and tests after syncing. Using the exact commit excludes later feature work.
