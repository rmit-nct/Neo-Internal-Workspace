# Recruitment guide for Admin and managers

Checked on 28/12/2026 on made-up data on one computer. Sending real emails has not been tested yet.

The app replaces the shared Excel sheet. The **Interviews** page is the new sheet: one line per slot, with the date, time, candidate, SID, room, note, "Mail sent" and attendance. Applicants never see it. They choose their slot on their own page, through a personal link.

"Manager" below means a head of Tech, HR or Marcom. All times are Vietnam time.

## Who can do what
| | Admin | Manager |
|---|---|---|
| **Applicants:** read applications, decide | everyone, for any department | only people who chose their department, for that department |
| **Interviews:** see the whole schedule, add and change slots, book, move and remove people, set rooms, send confirmations, note attendance | yes | yes, also for people of other departments |
| Mark a department as not available in a slot | any department | their own |
| Say what happened to an unconfirmed email | yes | no, ask Admin |
| **Overview, Emails, Settings**, deleting data | yes | no |

In the schedule a manager sees the name, SID and departments of everybody, because all departments share one schedule. The application behind a name opens only for people who chose their department.

## The whole round, step by step

### 1. Before registration (Admin)
1. **Settings > Registration:** set the first and the last day, switch "Accept applications" on and save. The last day counts in full, until midnight. Outside these days the form says that registration is closed.
2. **Settings > Result dates:** set these three. The app refuses another order.
   1. CV results, after registration is over
   2. Slot sign-up deadline, after the CV results
   3. Interview results, after the last interview
3. **Emails:** read the five emails and fill in "The part under every email" (see "The emails" below). Do this before the CV results go out: applicants are told to write to the contacts at the end of the email.

### 2. Decide on the CVs (managers, Admin)
**Applicants > CV round.** Each chosen department approves or rejects on its own. One approval is enough to pass. You can change a decision until the result emails go out, or until someone has decided about the interview.

### 3. Add the interview slots (managers, Admin)
Do this **before the CV result date**. In **Interviews**, press **Add slots**:
- "Several at once" cuts a part of a day into slots and can leave out a break. "One slot" adds a single one.
- One slot is for one applicant. Someone with two departments has one joint interview.
- All slots start after the sign-up deadline and end before the interview results.
- Two interviews at the same time need two different rooms.
- A **backup** slot is a reserve for staff. Applicants do not see it.
- If your department cannot be there, open the slot and mark it as not available. Applicants of your department then cannot choose it.

### 4. The CV results go out (by themselves)
After the CV result time, the app sends the emails at its next run. It waits, and the Overview says why, until:
- **every** application is decided
- the slot sign-up deadline is set and still to come
- there is a free slot that suits each person who passed

People who passed get a personal link. Whoever has that link can change that person's slot, so do not forward it.

### 5. Applicants choose
They can choose a slot, and change it, until the deadline. They cannot cancel it. At the deadline this closes by itself. From then on only staff can change something.

Who has no slot yet is at the top of **Interviews**. You can book someone there at any time after their result email was sent.

### 6. Rooms and confirmations, after the deadline (managers, Admin)
1. Book everyone who is still without a slot. You can use the backup slots now.
2. Press **Set room** at a day, fill in the room and tick the slots. If a slot is refused, the reason is next to it and the others are saved.
3. Press **Send confirmations**. You first see who gets an email and who is skipped, and why.
4. Look at **Needs attention**. When it is empty, everybody knows their time and room.

The applicant's page shows the room only after the confirmation was sent. If you change the time or the room later, the line says that the person needs an update: send again, and that email says that it replaces the earlier one.

**Removing someone from a slot sends no email. Tell the person yourself.**

### 7. The interview day
Note who came in the "Attendance" column. For someone who missed it, move them to another free slot and send the update.

### 8. Decide after the interviews (managers, Admin)
**Applicants > Interview.** Only departments that approved the CV save notes and decide. If two departments accept, the person joins their first choice.

### 9. The final results go out (by themselves)
After the interview result time, and when everybody in the interview round is decided. Accepted people are then ready for Membership.

### 10. Delete the data of rejected applicants (Admin)
**Settings > Delete rejected data**, when registration has ended, everything is decided and every email is confirmed as sent. It deletes their applications, CV files, decisions, notes and interview bookings, and their link stops working. **This cannot be undone.** A note in the schedule stays with its slot when a person moves, so do not write personal things there.

## The emails
**Emails** (Admin only) has five texts: CV passed, CV not passed, interview confirmation, accepted and not accepted. They are always in English, whatever language a person uses in the app.
- Change the subject and the message, look at the preview, and press save. New emails use it from then on. "Use the original text" brings the first version back.
- Words such as `{name}` or `{room}` are filled in for each person. Add them with the buttons. The ones marked "needed" cannot be left out.
- You can send a test to yourself. It uses made-up details.

**The part under every email** is the logo, the club name, campus, address, links and the officers with their email and phone. The club name, campus and address are there from the start. You add the links and the officers once, and the part is the same in all five emails. The logo is always there. Update it when the officers change.

## When something looks wrong
| You see | What to do |
|---|---|
| Result emails are held | The Overview says why: decide the waiting applicants, set a new sign-up deadline, or add slots |
| Someone has no slot that suits them | Add a slot when all their departments can come, or make a department available again. The Overview also warns about this after the results were sent |
| Fewer free slots than people | Add slots. This does not stop the emails |
| An interview email is **unconfirmed** | The app lost contact while sending, so nobody knows if it arrived. Admin looks in the email provider's log, opens the slot and says "It was sent" or "It was not sent". After "not sent" you can send again. Nothing is sent again by itself, so nobody gets it twice |
| A **result email** is not confirmed as sent (Overview) | Ask a developer to do "Unconfirmed result emails" below |
| "Not sent" after sending confirmations | The email service refused it. Try again in a few minutes |
| Someone lost their link | It is in the email that says they passed. It never changes, so they can look for that email again |
| "This link does not work" | The link was not copied in full, or the application was deleted |
| "Someone else ... meanwhile" | Another person changed the same slot or candidate. The page is up to date now, so look again |
| A result date cannot be edited | Those emails already started going out. This is on purpose |
| "Too many requests" | Wait a few minutes. What you did last was not saved |
| "Access denied" | You are signed in with another role. Sign out from the menu on your avatar |

If you move the sign-up deadline after the results went out, the emails still name the old one. Tell the people.

## For the person who installs the app
Settings go in the root `.env`, or in the settings of the hosting service. Never commit them. `.env.example` lists all of them. For recruitment:

| Setting | What it is |
|---|---|
| `APP_URL` | The address of the app, such as `https://workspace.example.org`. The personal links are made with it. It must start with `https://` as soon as the database or the email is a real one. Without it the CV results wait |
| `CRON_SECRET` | 32 or more random characters. The scheduled job must send it |
| `RESEND_API_KEY` | The key of the email provider. Without it, a local run writes emails to files in `NIW_LOCAL_DIR` instead |
| `MAIL_FROM` | The sender. Its domain must be verified at Resend |
| `APP_SECRET` | Also signs the personal links. **Changing it during a round breaks every link that was sent** |

**Database.** Recruitment uses the migrations 006 (decisions), 007 (semester settings), 008 (interview slots) and 009 (email texts). They only add. Member fees use 004 and 005: agree on the order before the shared database is migrated, because a database that already has 006 refuses 004 and 005 afterwards.

**The scheduled job.** Nothing sends the results without it. An external scheduler calls this every 15 to 60 minutes. Calling it more often is safe, because everyone gets each result once:
```
POST /api/phase1/jobs/release-results
x-cron-secret: <CRON_SECRET>
```
The answer lists for each round `sent`, `skipped` (sent earlier), `failed` (tried again next time) and, if there are any, `unconfirmed` and `deferred` (something changed during the run, next time again). When nothing was sent, `reason` says why. Interview confirmations do not need the job: staff send them.

**Unconfirmed result emails.** These are the rows in `niw_private.result_delivery` without `sent_at`. First wait two minutes, because a running job looks the same. Then look for the person in the log of the email provider:
- it was sent: set `sent_at` to that time
- it was not sent: delete the row, and the next run sends it
