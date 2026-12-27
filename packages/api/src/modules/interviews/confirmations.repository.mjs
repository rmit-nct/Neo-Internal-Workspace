// SQL for the confirmation emails: the columns version, claimed_* and sent_* of interview_booking.

// Longer than sending one email can take (the mailer gives up after 10 seconds).
const STUCK = "b.claimed_at < clock_timestamp() - interval '2 minutes'";

/** The applications whose booking has a room and a time or room that was not emailed yet, by time. */
export async function listUnsent(sql, semesterId) {
  const rows = await sql(
    `SELECT b.application_id AS id FROM niw_private.interview_booking b JOIN niw_private.interview_slot s ON s.id=b.slot_id
      WHERE s.term=$1 AND s.room IS NOT NULL AND coalesce(b.sent_version, 0) < b.version ORDER BY s.starts_at, b.id`,
    [semesterId],
  );
  return rows.map((row) => row.id);
}

/**
 * One booking with its slot and the email address of the person, or undefined. `stuck` means that its
 * email was claimed so long ago that nobody can still be sending it.
 */
export async function findConfirmation(sql, semesterId, applicationId) {
  const [row] = await sql(
    `SELECT b.id, b.version, b.claimed_version AS "claimedVersion", b.sent_version AS "sentVersion", ${STUCK} AS stuck,
            s.id AS "slotId", s.room, s.starts_at AS "startsAt", s.ends_at AS "endsAt", s.starts_at > clock_timestamp() AS future, a.email
       FROM niw_private.interview_booking b
       JOIN niw_private.interview_slot s ON s.id=b.slot_id
       JOIN niw_private.applications a ON a.id=b.application_id
      WHERE s.term=$1 AND b.application_id=$2`,
    [semesterId, applicationId],
  );
  return row;
}

export function claimVersion(sql, bookingId) {
  return sql("UPDATE niw_private.interview_booking SET claimed_version=version, claimed_at=clock_timestamp() WHERE id=$1", [bookingId]);
}

/** Give the claim back, so the email can be sent again. */
export function freeVersion(sql, bookingId, version) {
  return sql(
    "UPDATE niw_private.interview_booking SET claimed_version=NULL, claimed_at=NULL WHERE id=$1 AND claimed_version=$2",
    [bookingId, version],
  );
}

/** Save that the claimed email was sent. Returns the version the booking has by now, or undefined when it is gone. */
export async function markVersionSent(sql, bookingId, version) {
  const [row] = await sql(
    `UPDATE niw_private.interview_booking SET sent_version=claimed_version, sent_at=clock_timestamp(), claimed_version=NULL, claimed_at=NULL
      WHERE id=$1 AND claimed_version=$2 RETURNING version`,
    [bookingId, version],
  );
  return row?.version;
}
