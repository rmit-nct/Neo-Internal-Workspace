export const MEMBER_FEE_VND = 150_000;
const DEPARTMENT_CODE = Object.freeze({ tech: "T", hr: "HR", marcom: "M" });

const feeColumns = `f.id, f.user_id, f.semester_id, f.amount_vnd,
  f.transfer_ref, f.paid_at`;

function toFee(row) {
  if (!row) return null;
  return {
    feeId: row.id,
    userId: row.user_id,
    semesterId: row.semester_id,
    amountVnd: row.amount_vnd,
    transferRef: row.transfer_ref,
    status: row.paid_at === null ? "unpaid" : "paid",
    paidAt: row.paid_at === null ? null : new Date(row.paid_at).toISOString(),
  };
}

/** The semester settings owner sets the term letter explicitly. The year is
 * snapped from the configured semester start (legacy registration start fallback),
 * not the current clock. A series cannot be changed once assigned. */
export async function configureFeeReferenceSeries(sql, { semesterId, semesterCode }) {
  if (!["A", "B", "C"].includes(semesterCode)) throw Error("Semester code must be A, B or C.");
  await sql(`INSERT INTO niw_private.member_fee_reference_series(semester_id,semester_code,reference_year)
    SELECT id,$2,extract(year from coalesce(semester_start, starts))::integer
    FROM niw_private.semester WHERE id=$1 ON CONFLICT (semester_id) DO NOTHING`, [semesterId, semesterCode]);
  const [series] = await sql(`SELECT semester_code, reference_year FROM niw_private.member_fee_reference_series
    WHERE semester_id=$1`, [semesterId]);
  if (!series) throw Error("Semester does not exist.");
  if (series.semester_code !== semesterCode) throw Error("The semester's transfer reference series is already fixed.");
  return series;
}

async function readFee(sql, userId, semesterId) {
  const [row] = await sql(`SELECT ${feeColumns} FROM niw_private.member_fee f
    JOIN niw_private.app_user u ON u.id = f.user_id
    WHERE f.user_id = $1 AND f.semester_id = $2 AND u.active`, [userId, semesterId]);
  return toFee(row);
}

/** Called by the accepted-member/roster service, not by an unauthenticated client.
 * Pass its transaction-bound sql function so roster creation and fee creation commit together.
 */
export async function ensureMemberFee(sql, { userId, semesterId }) {
  const existing = await readFee(sql, userId, semesterId);
  if (existing) return existing; // already issued refs never change or consume another number
  const [user] = await sql(`SELECT r.department_id FROM niw_private.roster_member r
    JOIN niw_private.app_user u ON u.id=r.user_id WHERE u.active AND r.user_id=$1 AND r.semester_id=$2`, [userId, semesterId]);
  const dept = DEPARTMENT_CODE[user?.department_id];
  if (!user || !dept) throw Error("Fee requires an active, provisioned NIW user on the semester roster.");
  const [series] = await sql(`SELECT semester_code, reference_year FROM niw_private.member_fee_reference_series
    WHERE semester_id=$1`, [semesterId]);
  if (!series) throw Error("Configure the semester's A/B/C payment reference series before creating member fees.");

  // Allocate independently per semester and department. A single statement obtains
  // the counter's row lock, increments and creates the fee atomically. Concurrent
  // requests for the same roster key may leave gaps, but can never issue duplicates.
  await sql(`WITH allocated AS (
      INSERT INTO niw_private.member_fee_reference_counter AS c(semester_id,department_id,last_number)
      VALUES ($2,$3,1) ON CONFLICT (semester_id, department_id) DO UPDATE
      SET last_number=c.last_number+1 WHERE c.last_number<99999 RETURNING last_number
    ) INSERT INTO niw_private.member_fee(user_id, semester_id, amount_vnd, transfer_ref)
      SELECT $1,$2,$4,$5 || lpad(last_number::text,5,'0') FROM allocated
      ON CONFLICT (user_id,semester_id) DO NOTHING`,
    [userId, semesterId, user.department_id, MEMBER_FEE_VND,
      `NCTSEM${series.semester_code}${series.reference_year}${dept}`]);
  const fee = await readFee(sql, userId, semesterId);
  if (!fee) throw Error("Department fee reference series is exhausted (maximum 99999 per semester).");
  return fee;
}

/** Resolved actor ID only; the HTTP layer must authorize it before calling. */
export async function readCurrentMemberFee(sql, userId) {
  const [row] = await sql(`SELECT ${feeColumns} FROM niw_private.member_fee f
    JOIN niw_private.semester s ON s.id = f.semester_id
    JOIN niw_private.app_user u ON u.id = f.user_id
    WHERE f.user_id = $1 AND s.is_current AND u.active`, [userId]);
  return toFee(row);
}
