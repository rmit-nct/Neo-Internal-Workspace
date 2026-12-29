# NIW Phase 1 requirements

Source: NCT Internal Workspace – Phase 1 proposal, Requirements §§1–6 and Priorities §7. The lead approved a standalone NIW repository with later hub integration. The revised NIW_progress.xlsx Tasks and Team sheets govern allocation. Tracker status describes planned work. See [Architecture](ARCHITECTURE.md) for implementation status.

## 1. Roles, sign-in and semester settings — must have

- Only provisioned accounts sign in with an RMIT student email and a one-time code. Require sign-in again after three days.
- Store role and department. Admin (President, two VPs, CFO) manages all semesters, settings, registration, applicants, decisions, members, fees and workshop schedule. Managers review recruitment and manage members in their own department. The two Tech Managers also manage Tech projects, workshops, proposals and milestone emails. Members access their own profile, fee, projects and tasks and may propose workshops. Project Lead is a project assignment.
- Managers add, remove and deactivate their department’s members. Admin can do so across departments. Preview CSV roster imports before confirmation.
- Admin configures semester start, registration window, CV and interview result dates and milestone dates per semester.

## 2. Landing page and public registration — must have

- Provide a public workspace landing page and an Admin-controlled registration window.
- Collect full name, student email, date of birth, phone, Facebook link, school (TBS, SCD or SSET), major and current semester. Record first and optional second position choice. Options are Technology, HR and four Marketing positions (Content Writer, Content Creator, Graphic Designer, Video Editor).
- Collect motivation, expectations, questions, consent to personal-data processing and a PDF CV up to 10 MB. Require a portfolio for Graphic Designer applicants.
- Verify the student email with a one-time code. Apply rate limits and a bot check before review. Managers can mark spam.

## 3. Recruitment review — must have, all departments

- Admin sees every applicant and decision. Managers see applicants choosing their department in either position. Show name, email, school, major, semester, both choices, submission date, CV and status. Open personal details and long answers in a panel. Preview the PDF in-page and allow download.
- Each chosen department approves or rejects the CV. Any approval advances the applicant. On the configured result date, send pass emails with the departmental external booking link, or rejection emails closing the application. If any application in the round is undecided, hold the whole batch and warn managers and Admin.
- Both chosen departments interview jointly. Each manager records notes and a decision. Email results on the configured date with the same batch hold. Assign the sole approving department, or first choice if both approve. Each member belongs to one department.
- Automatically provision each accepted account, add its member to the new semester roster and create the semester fee. Restrict applicant data to authorized reviewers. Delete rejected applicants’ data after the round closes. Use an external booking link per department in Phase 1.

## 4. Member fee — must have

- Charge VND 150,000 once per semester, with no exemptions. Unpaid members retain access and receive reminders. After sign-in, show a dismissible VietQR pop-up with amount and unique transfer content. Keep the banner until paid.
- Match payments via a SePay webhook on a dedicated virtual account. Route wrong amounts, content and duplicate transfers to Admin’s Needs review queue. Retain private manual proof upload and review as fallback.
- Admin manages semester fee setup, receiving account, payment status dashboard, reminders and CSV export. Demonstrate in SePay test mode. Real payments await go-live.

## 5. Tech department semester workflow

- **Project foundation.** Tech Manager creates semester projects, assigns one lead and team members, links GitHub and resources, and displays repository activity. The proposal identifies these as capabilities to reuse from the earlier tool.
- **Must have.** Schedule Kick-start, Midterm showcase + mentor, and Demo day emails by semester. Admin sets date, time, room and agenda for the new-member first meeting email. Admin or Tech Manager publishes workshops with title, date, time, room, description and Microsoft Forms link. Email members on publication. In-app notifications are optional.
- **Should have — task board.** Only the project lead creates and assigns tasks within the team, with deadlines and attachments. Move from To do to In progress to Waiting for review to Done. Require file, image or link evidence for review. The lead approves or returns with a comment. Send deadline reminder emails.
- **Should have — proposals.** Give members a workshop template and filled example. Tech Manager approves, rejects or returns with section-specific comments. Allow edits on return, version each resubmission, retain rejected drafts for reuse next semester and make the approved proposer workshop lead. Defer proposals first if time slips.

## 6. Technical requirements and release

- Develop here with Next.js, TypeScript, Bun, Turborepo, Supabase and a separate Express app. Integrate into rmit-nct/hub later. Reuse the Project Management Tools foundation and rebuild the existing fee tool’s payment logic against the common data model.
- Send email via Resend from the club address. Run scheduled work from external cron. Support responsive phone layouts and PWA installation, short-lived links to private files and audit records for sensitive actions.
- Use a separate staging Supabase project with sample data. Supply migrations and a reproducible demo seed. Leave both existing tools’ production databases untouched.
- Release deliverables include the EBMB staging demo from registration through payment and the Tech workflow, Admin/manager guide, setup and contribution documentation, weekly report link and demo video.

**Outside Phase 1:** HR event and Marcom content workflows, weekly reporting and rubric-scoring product features, in-app interview booking, club fund tracking, native mobile apps and production-data migration.
