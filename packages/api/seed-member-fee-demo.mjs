import { connect } from "./database.mjs";
import { FEE_DEMO_ACCOUNTS, feeDemoEnabled } from "./member-fee-demo.mjs";
import { configureFeeReferenceSeries, ensureMemberFee } from "./member-fee.mjs";
import { pathToFileURL } from "node:url";

export async function seedMemberFeeDemo() {
  if (!feeDemoEnabled()) throw Error("Fee fixtures require NIW_FEE_DEMO=1 and isolated local PGlite.");
  const { sql, close } = await connect();
  try {
    await sql("BEGIN");
    const [semester] = await sql("SELECT id FROM niw_private.semester WHERE is_current");
    if (!semester) throw Error("Seed the current semester first (bun run db:seed:dev).");
    // The local fixture's opaque 'local-dev' ID has no letter. Supply the desired
    // demo term explicitly; the year is read from the stored start date.
    const [series] = await sql("SELECT semester_code FROM niw_private.member_fee_reference_series WHERE semester_id=$1", [semester.id]);
    if (!series) await configureFeeReferenceSeries(sql, { semesterId: semester.id, semesterCode: process.env.NIW_FEE_DEMO_SEMESTER_CODE || "C" });
    for (const fixture of Object.values(FEE_DEMO_ACCOUNTS)) {
      await sql(`INSERT INTO niw_private.app_user(email,role,department_id)
        VALUES ($1,'member',$2) ON CONFLICT(email) DO NOTHING`, [fixture.email, fixture.department]);
      const [user] = await sql(`SELECT id FROM niw_private.app_user
        WHERE email=$1 AND role='member' AND department_id=$2 AND active`, [fixture.email, fixture.department]);
      if (!user) throw Error("A demo identity conflicts with an existing local record.");
      const fee = await ensureMemberFee(sql, { userId: user.id, semesterId: semester.id });
      // Only the explicit paid fixture simulates an already reconciled payment.
      if (fixture.paid) await sql("UPDATE niw_private.member_fee SET paid_at=COALESCE(paid_at,now()) WHERE id=$1", [fee.feeId]);
    }
    await sql("COMMIT");
  } catch (error) {
    await sql("ROLLBACK");
    throw error;
  } finally {
    await close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await seedMemberFeeDemo();
  console.log("Local fee fixtures ready (tech-member: unpaid; hr-member: paid).");
}
