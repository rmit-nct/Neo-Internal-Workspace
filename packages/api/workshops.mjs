import { send as sendMail } from "./mailer.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const FORM_HOSTS = ["forms.office.com", "forms.microsoft.com", "forms.cloud.microsoft"];
const SEVEN_HOURS = 7 * 60 * 60 * 1000;
// After this long an email that is still waiting belongs to a server that stopped, so it can be sent again.
const STALE = "changed_at < now() - interval '10 minutes'";
// Everyone but deactivated accounts. Someone whose account is not ready yet still gets email.
const REACHABLE = "(u.active OR u.auth_user_id IS NULL)";
// Whether anyone already has an email about workshop w. "sending" counts: that email may have gone out.
const TOLD = `EXISTS (SELECT 1 FROM niw_private.workshop_email x JOIN niw_private.workshop_notice y ON y.id = x.notice_id
  WHERE y.workshop_id = w.id AND x.status IN ('sent', 'sending'))`;
const OF_WORKSHOP = "notice_id IN (SELECT id FROM niw_private.workshop_notice WHERE workshop_id = $1)";
// Several refusals in a row mean that the mail service is down: stop instead of trying everyone.
const MAX_FAILURES_IN_A_ROW = 3;

const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const openings = {
  announced: { subject: "NCT workshop: ", text: (title) => `NEO Culture Tech has a new workshop: ${title}` },
  updated: { subject: "Updated: NCT workshop: ", text: (title) => `The details of this workshop have changed: ${title}\nPlease use the information below.` },
  cancelled: { subject: "Cancelled: NCT workshop: ", text: (title) => `This workshop is cancelled and will not take place: ${title}` },
};
export function workshopEmail({ kind, title, starts_at, ends_at, room, description, form_url }) {
  const [start, end] = [new Date(starts_at), new Date(ends_at)];
  const open = kind !== "cancelled";
  return {
    subject: openings[kind].subject + title,
    text: [
      "Hello,",
      openings[kind].text(title),
      `Date: ${when.format(start)}\nTime: ${clock.format(start)} - ${clock.format(end)} (Vietnam time, UTC+7)\nRoom: ${room}`,
      ...(open && description ? [description] : []),
      ...(open ? [`Register here: ${form_url}`] : ["If you registered, you do not need to do anything."]),
      (open ? "See you there," : "We are sorry for the change,") + "\nNEO Culture Tech",
    ].join("\n\n"),
  };
}

export function workshopRoutes(api, { sql, reject, send = sendMail }) {
  const canManage = ({ role, dept }) => role === "admin" || (role === "manager" && dept === "tech");
  const mustManage = (req) => {
    if (!canManage(req.staff)) reject("Admin or Tech Manager access required.", 403);
  };
  const currentSemester = async () => {
    const [row] = await sql("SELECT id FROM niw_private.semester WHERE is_current");
    if (!row) reject("No current semester.", 409);
    return row.id;
  };

  function text(value, field, max) {
    if (typeof value !== "string") reject("Check " + field + ".");
    const clean = value.trim().normalize("NFC");
    if (clean.length > max) reject("Check " + field + ".");
    return clean;
  }
  // Title and room go into one line of the email.
  const line = (value, field, max) => text(typeof value === "string" ? value.replace(/\s+/g, " ") : value, field, max);
  // "2027-01-05T09:00:00+07:00": always Vietnam time, so nobody's computer decides the hour.
  const vietnamTime = (date) => new Date(+date + SEVEN_HOURS).toISOString();
  function readTime(value, field) {
    if (value === null || value instanceof Date) return value;
    const time = new Date(typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+07:00$/.test(value) ? value : NaN);
    if (Number.isNaN(+time) || vietnamTime(time).slice(0, 16) !== value.slice(0, 16)) reject("Check " + field + ".");
    return time;
  }
  function readWorkshop(body) {
    const title = line(body.title, "title", 120);
    if (!title) reject("Check title.");
    const formUrl = text(body.formUrl ?? "", "formUrl", 500);
    // This address is emailed to the whole club, so only Microsoft Forms is accepted.
    const url = URL.canParse(formUrl) ? new URL(formUrl) : null;
    if (formUrl && !(url?.protocol === "https:" && FORM_HOSTS.includes(url.hostname))) reject("Check formUrl.");
    const status = body.status ?? "draft";
    if (!["draft", "published"].includes(status)) reject("Check status.");
    const workshop = {
      title, formUrl, status,
      startsAt: readTime(body.startsAt ?? null, "startsAt"),
      endsAt: readTime(body.endsAt ?? null, "endsAt"),
      room: line(body.room ?? "", "room", 120),
      description: text(body.description ?? "", "description", 2000),
    };
    const { startsAt, endsAt } = workshop;
    // A workshop ends on the day it starts.
    if (endsAt && !(startsAt && endsAt > startsAt && vietnamTime(endsAt).slice(0, 10) === vietnamTime(startsAt).slice(0, 10)))
      reject("Check endsAt.");
    if (status === "published" && !(endsAt && workshop.room && formUrl))
      reject("A published workshop needs a date, start and end time, a room and a registration link.", 409);
    return workshop;
  }

  async function findWorkshop(req) {
    const [row] = UUID.test(req.params.id)
      ? await sql(
          `SELECT id, title, starts_at AS "startsAt", ends_at AS "endsAt", room, description, form_url AS "formUrl", status
             FROM niw_private.workshop WHERE id = $1 AND semester_id = $2`, [req.params.id, await currentSemester()])
      : [];
    if (!row) reject("Unknown workshop.", 404);
    return row;
  }

  // Sends what is waiting, one person at a time. Each row is claimed before its email goes out, so two runs at once
  // never write to the same person. Taking the workshop back to draft stops it.
  async function deliver(id) {
    let failures = 0;
    while (failures < MAX_FAILURES_IN_A_ROW) {
      const [next] = await sql(
        `UPDATE niw_private.workshop_email e SET status = 'sending', changed_at = now()
           FROM niw_private.workshop_notice n, niw_private.workshop w, niw_private.app_user u
          WHERE n.id = e.notice_id AND w.id = n.workshop_id AND u.id = e.user_id AND e.status = 'waiting'
            AND w.status = CASE n.kind WHEN 'cancelled' THEN 'cancelled' ELSE 'published' END
            AND (e.notice_id, e.user_id) = (
              SELECT q.notice_id, q.user_id FROM niw_private.workshop_email q JOIN niw_private.workshop_notice m ON m.id = q.notice_id
               WHERE m.workshop_id = $1 AND q.status = 'waiting' LIMIT 1 FOR UPDATE OF q SKIP LOCKED)
         RETURNING e.notice_id, e.user_id, u.email, n.kind, w.title, w.starts_at, w.ends_at, w.room, w.description, w.form_url`, [id]);
      if (!next) return;
      let status = "sent";
      try {
        await send({ to: next.email, ...workshopEmail(next), key: `workshop-${next.notice_id}-${next.user_id}` });
        failures = 0;
      } catch {
        status = "failed";
        failures += 1;
      }
      await sql("UPDATE niw_private.workshop_email SET status = $3, changed_at = now() WHERE notice_id = $1 AND user_id = $2",
        [next.notice_id, next.user_id, status]);
    }
    await sql(`UPDATE niw_private.workshop_email SET status = 'failed', changed_at = now() WHERE status = 'waiting' AND ${OF_WORKSHOP}`, [id]);
  }
  // The answer does not wait for the emails: a whole club takes a while. The page shows how far they are.
  const deliverLater = (id) =>
    void deliver(id).catch((error) => console.error("Workshop emails stopped:", error.message));

  api.get("/staff/workshops", async (req, res) => {
    const manager = canManage(req.staff);
    const items = await sql(
      `SELECT w.id, w.title, w.starts_at AS "startsAt", w.ends_at AS "endsAt", w.room, w.description, w.form_url AS "formUrl", w.status,
         CASE WHEN $2 THEN (SELECT json_build_object(
             'told', ${TOLD},
             'sent', count(*) FILTER (WHERE status = 'sent'),
             'waiting', count(*) FILTER (WHERE status IN ('waiting', 'sending') AND NOT ${STALE}),
             'unsent', count(*) FILTER (WHERE status = 'failed' OR (status <> 'sent' AND ${STALE})))
           FROM niw_private.workshop_email e JOIN niw_private.workshop_notice n ON n.id = e.notice_id WHERE n.workshop_id = w.id) END AS emails
         FROM niw_private.workshop w
        WHERE w.semester_id = $1 AND ($2 OR w.status <> 'draft')
        ORDER BY w.starts_at NULLS LAST, w.title, w.id`, [await currentSemester(), manager]);
    res.json({ items });
  });

  // Always a draft. Publishing is its own step, because it writes to the whole club.
  api.post("/staff/workshops", async (req, res) => {
    mustManage(req);
    const w = readWorkshop({ ...req.body, status: "draft" });
    const [row] = await sql(
      `INSERT INTO niw_private.workshop(semester_id, title, starts_at, ends_at, room, description, form_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [await currentSemester(), w.title, w.startsAt, w.endsAt, w.room, w.description, w.formUrl]);
    res.status(201).json({ id: row.id });
  });

  // Fields that are left out keep their value. {"status": "published"} publishes and emails everyone on this semester's
  // roster, except people whose account was deactivated. Publishing again only reaches people without that email yet.
  // {"notify": true} also sends the new details to those who already had one. Someone whose email is still waiting or
  // failed gets no extra one: theirs is written when it goes out, with the new details in it.
  api.patch("/staff/workshops/:id", async (req, res) => {
    mustManage(req);
    const current = await findWorkshop(req);
    if (current.status === "cancelled") reject("This workshop is cancelled.", 409);
    const w = readWorkshop({ ...current, ...req.body });
    const notify = req.body?.notify ?? false;
    if (typeof notify !== "boolean") reject("Check notify.");
    if (notify && w.status !== "published") reject("Only a published workshop is emailed.", 409);
    const publishing = w.status === "published" && current.status === "draft";
    if ((publishing || notify) && w.startsAt <= new Date()) reject("This workshop is in the past.", 409);
    const [saved] = await sql(
      `WITH saved AS (
         UPDATE niw_private.workshop SET title = $2, starts_at = $3, ends_at = $4, room = $5, description = $6, form_url = $7,
           status = $8, updated_at = now()
          WHERE id = $1 AND status <> 'cancelled' RETURNING id, semester_id
       ), announced AS (
         INSERT INTO niw_private.workshop_notice(workshop_id, kind) SELECT id, 'announced' FROM saved WHERE $9
         ON CONFLICT (workshop_id, kind) WHERE kind <> 'updated' DO UPDATE SET kind = excluded.kind RETURNING id
       ), queued AS (
         INSERT INTO niw_private.workshop_email(notice_id, user_id)
         SELECT a.id, u.id FROM announced a, saved s
           JOIN niw_private.roster_member r ON r.semester_id = s.semester_id
           JOIN niw_private.app_user u ON u.id = r.user_id AND ${REACHABLE}
         ON CONFLICT DO NOTHING
       ), updated AS (
         INSERT INTO niw_private.workshop_notice(workshop_id, kind) SELECT id, 'updated' FROM saved WHERE $10 RETURNING id
       ), told AS (
         INSERT INTO niw_private.workshop_email(notice_id, user_id)
         SELECT updated.id, u.id FROM updated, niw_private.workshop_notice n
           JOIN niw_private.workshop_email e ON e.notice_id = n.id
           JOIN niw_private.app_user u ON u.id = e.user_id AND ${REACHABLE}
          WHERE n.workshop_id = $1 GROUP BY updated.id, u.id
         HAVING bool_or(e.status IN ('sent', 'sending')) AND NOT bool_or(e.status IN ('waiting', 'failed'))
       )
       SELECT id FROM saved`,
      [current.id, w.title, w.startsAt, w.endsAt, w.room, w.description, w.formUrl, w.status, publishing, notify]);
    if (!saved) reject("This workshop is cancelled.", 409);
    if (publishing || notify) deliverLater(current.id);
    res.json({ id: current.id });
  });

  // For good: members keep seeing it, marked as cancelled, and everyone who was told about it gets one email.
  // Also for a draft that was published before, as long as it is complete: a cancelled workshop shows when and where.
  api.post("/staff/workshops/:id/cancel", async (req, res) => {
    mustManage(req);
    const { id } = await findWorkshop(req);
    const [cancelled] = await sql(
      `WITH saved AS (
         UPDATE niw_private.workshop w SET status = 'cancelled', updated_at = now()
          WHERE id = $1 AND starts_at > now() AND (status = 'published'
            OR (status = 'draft' AND ends_at IS NOT NULL AND room <> '' AND form_url <> '' AND ${TOLD})) RETURNING id
       ), notice AS (
         INSERT INTO niw_private.workshop_notice(workshop_id, kind) SELECT id, 'cancelled' FROM saved RETURNING id
       ), told AS (
         INSERT INTO niw_private.workshop_email(notice_id, user_id)
         SELECT DISTINCT notice.id, u.id FROM notice, niw_private.workshop_notice n
           JOIN niw_private.workshop_email e ON e.notice_id = n.id AND e.status <> 'failed'
           JOIN niw_private.app_user u ON u.id = e.user_id AND ${REACHABLE}
          WHERE n.workshop_id = $1
       ), dropped AS (
         DELETE FROM niw_private.workshop_email WHERE status IN ('waiting', 'failed') AND ${OF_WORKSHOP} AND EXISTS (SELECT 1 FROM saved)
       )
       SELECT id FROM saved`, [id]);
    if (!cancelled) reject("Only an upcoming workshop that members know about can be cancelled.", 409);
    deliverLater(id);
    res.json({ id });
  });

  // Drafts only: a published workshop is taken back to draft first, so members never lose one by a single click.
  // One that people were emailed about is cancelled instead, so they hear of it. Once its time has passed it can go.
  api.delete("/staff/workshops/:id", async (req, res) => {
    mustManage(req);
    const { id } = await findWorkshop(req);
    const removed = await sql(
      `DELETE FROM niw_private.workshop w WHERE id = $1 AND status = 'draft' AND (starts_at <= now() OR NOT ${TOLD}) RETURNING id`, [id]);
    if (!removed.length) reject("Only a draft that nobody was emailed about can be deleted.", 409);
    res.sendStatus(204);
  });

  // Tries again for the people whose email did not go out. Nobody who got it is written to twice.
  api.post("/staff/workshops/:id/emails", async (req, res) => {
    mustManage(req);
    const { id, status, startsAt } = await findWorkshop(req);
    if (status === "draft" || startsAt <= new Date()) reject("Only an upcoming workshop that is not a draft is emailed.", 409);
    await sql(
      `UPDATE niw_private.workshop_email SET status = 'waiting', changed_at = now()
        WHERE ${OF_WORKSHOP} AND (status = 'failed' OR (status <> 'sent' AND ${STALE}))`, [id]);
    deliverLater(id);
    res.status(202).json({ id });
  });
}
