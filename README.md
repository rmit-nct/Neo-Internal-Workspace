# NCT Internal Workspace

NIW brings recruitment, membership, semester fees and Tech projects into one application for NEO Culture Tech. Develop Phase 1 in this standalone repository. Integration with rmit-nct/hub comes later.

## Start here

Read [Phase 1 requirements](docs/REQUIREMENTS.md), [architecture and shared contracts](docs/ARCHITECTURE.md) and [assistant instructions](AGENTS.md). The latest approved NIW_progress.xlsx assigns work. The [design rules](docs/DESIGN.md) and [theme tokens](docs/THEME.md) govern the UI.

| Path | Purpose |
| --- | --- |
| `packages/frontend` | Next.js App Router, TypeScript, React, Tailwind, Radix/shadcn, Phosphor, next-intl, next-themes, Zod and PDF preview. Routes in `src/app`, recruitment in `src/features`, common UI in `src/shared`. |
| `packages/api` | Express, pg/PGlite, Multer, rate limiting and PDF validation. Server, database bootstrap, recruitment routes and Node tests. |
| `docs` | Requirements, architecture, design, theme checks and historical staging notes. |
| Root | Bun workspace and lockfile, Turbo tasks, existing Dockerfile and Render blueprint. |

## Local setup (PowerShell)

Use Node.js 24 and Bun 1.4.5 on PATH. From the repository root, with network access for packages and the build-time Google font, run:

```powershell
bun install --frozen-lockfile
bun run build
bun run typecheck
npm --prefix packages/api test
```

The frozen workspace install covers both packages. For local development use a clean shell without staging credentials. Start the built frontend and API together:

```powershell
$env:NIW_LOCAL_DIR = Join-Path (Get-Location).Path '.niw-local/dev'
$env:NIW_USE_BUILD = '1'
Set-Location packages/frontend
node ../api/server.mjs
```

Open [the application](http://localhost:3000/apply) or [the applicant desk](http://localhost:3000/admin/applicants). Stop with Ctrl+C. Express serves both on the same origin. The current next-intl config resolves relative to the working directory, so start the combined server from `packages/frontend`. The root start scripts fail this check on the reviewed baseline. Root `bun run dev` targets the frontend only.

**Database.** With DATABASE_URL unset, first startup initializes local PGlite and the legacy schema automatically. Local state includes its private test identities, signing key and simulated registration mail. Keep it under the ignored `.niw-local/`. No separate database service is required locally. Startup also runs DDL and inserts seeds when DATABASE_URL is set. Point it only at an isolated staging database approved for this purpose.

## Runtime configuration

Supply variables through the process environment. Keep private values out of source control. A plain root .env is not automatically loaded by the Express entry point.

| Variable | Use |
| --- | --- |
| DATABASE_URL | Optional local override. Staging requires a connection string for its dedicated Supabase PostgreSQL database with permission to initialize the private schema. |
| APP_SECRET | Local signing key is generated if unset. Staging requires a private, persistent value of at least 32 characters. |
| RESEND_API_KEY, MAIL_FROM | Omit both locally for simulated mail. Staging requires a Resend key and authorized club sender. |
| NODE_ENV, PORT | Production mode requires all four staging values above. Local default binds loopback on port 3000. |
| NIW_LOCAL_DIR, NIW_USE_BUILD | Local private data directory (default .niw-local/demo relative to process directory). Set NIW_USE_BUILD=1 for the built Next app. |
| API_ONLY, NIW_IN_PROCESS_TEST, NIW_SEED_DIR | API_ONLY=1 skips Next. The other two are test harness settings. Leave unset for normal runs and use default disposable stores for tests. |
| NIW_CV_LINK_SECONDS, RENDER | Signed CV lifetime defaults to 60 seconds. RENDER=true enables the existing one-hop proxy setting on Render. |

Staging deployment is pending. The blueprint still selects the deleted branch. The approved private storage, external jobs and payment configuration are future work. See [implementation gaps](docs/ARCHITECTURE.md).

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

**Verification on the reviewed code.** Node 24.18.0 and Bun 1.4.5 on Windows completed the commands above, including 14 API tests. The frozen install reported two blocked postinstalls. Both theme checks (`node docs/tools/theme-check.mjs tokens` and `contrast`) passed. HTTP smoke checks on the combined built server returned 307 from / to /apply, 200 for /apply, /admin/applicants and /api/phase1/health, and 401 for an unsigned /api/phase1/staff/me request. No lint script is defined. Browser interaction, external mail, hosted Supabase, Docker and staging deployment were not verified.
