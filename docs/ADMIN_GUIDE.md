# Recruitment guide for Admin and managers

Draft, 27/12/2026. Checked on local sample data only; real email sending has not been tested yet.

## Who can do what
| | Admin | Department manager |
|---|---|---|
| Applicants | everyone, may decide for any department | only people who chose their department, decides for that department only |
| Overview, Settings, deleting data | yes | no |

## A recruitment round, step by step
1. **Settings > Registration:** set the first and last day, switch "Accept applications" on, Save. The last day counts in full, until midnight Vietnam time.
2. **Settings > Result dates:** set the CV and interview result times. The CV results cannot be before registration is over.
3. **Settings > Booking links:** add one https link per department. CV results wait until every department that will interview someone has its link.
4. **Applicants > CV round:** each chosen department approves or rejects on its own. One approval is enough to pass. A decision can be changed until the result emails go out or an interview decision exists.
5. After the CV result time, the scheduled job sends the emails, but only when **every** application is decided. The Overview shows who is still waiting.
6. **Applicants > Interview:** departments that approved the CV save notes and decide. If two departments accept, the first choice gets the person.
7. After the interview result time, the job sends those emails. Accepted people then become available to Membership.
8. **Settings > Delete rejected data:** when registration has ended, everything is decided and every email is confirmed, delete the rejected applicants' data. This cannot be undone.

## When something looks wrong
| You see | What to do |
|---|---|
| Result emails are held | Open the Overview: decide the waiting applicants or add the missing booking link |
| A result date cannot be edited | Its emails already started going out. This is on purpose |
| Unconfirmed emails | The server stopped while sending. Ask a developer to do "Unconfirmed emails" below. Nothing is resent automatically, so nobody gets two emails |
| "Access denied" | You are signed in with another role. Sign out from the menu on your avatar |

## Setup for developers
Settings go in the root `.env` (never commit it): `DATABASE_URL`, `APP_SECRET`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `MAIL_FROM`, and `CRON_SECRET` (32 or more random characters). Without `RESEND_API_KEY`, local runs write emails to files.

**Before the shared database is migrated:** agree the migration numbers. Member fees use 004 and 005, recruitment uses 006 and 007. A database that already has 006 refuses 004 and 005 afterwards.

**Result emails.** An external scheduler calls this every 15 to 60 minutes. Calling it more often than needed is safe:
```
POST /api/phase1/jobs/release-results
x-cron-secret: <CRON_SECRET>
```
The answer lists, per round, `sent`, `skipped`, `failed` (tried again next time) and, if any, `unconfirmed`.

**Unconfirmed emails.** Rows in `niw_private.result_delivery` without `sent_at`. First wait a minute, because a running job also looks like this. Then look the person up in Resend's log:
- it was sent: set `sent_at` to that time
- it was not sent: delete the row, and the next run sends it
