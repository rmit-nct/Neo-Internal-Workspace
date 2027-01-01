import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { configureFeeReferenceSeries, ensureMemberFee, readCurrentMemberFee, MEMBER_FEE_VND } from "../member-fee.mjs";

test("member fees are unique per roster key and current semester is read from settings", async () => {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === "production") throw Error("Local tests only.");
  const dir = await mkdtemp(path.join(tmpdir(), "niw-fee-data-"));
  process.env.NIW_LOCAL_DIR = dir;
  const { migrate } = await import("../migrate.mjs");
  const { connect } = await import("../database.mjs");
  try {
    await migrate();
    const { sql, close } = await connect();
    try {
      await sql(`INSERT INTO niw_private.semester(id,starts,ends,opened,is_current)
        VALUES ('term-a','2026-02-01','2026-05-31',true,true),
               ('term-b','2027-10-01','2028-01-31',false,false)`);
      await configureFeeReferenceSeries(sql, { semesterId: "term-a", semesterCode: "A" });
      await configureFeeReferenceSeries(sql, { semesterId: "term-b", semesterCode: "C" });
      await assert.rejects(configureFeeReferenceSeries(sql, { semesterId: "term-a", semesterCode: "B" }), /already fixed/);
      const [member] = await sql(`INSERT INTO niw_private.app_user(email,role,department_id)
        VALUES ('s0000001@rmit.edu.vn','member','tech') RETURNING id`);
      const [other] = await sql(`INSERT INTO niw_private.app_user(email,role,department_id)
        VALUES ('s0000002@rmit.edu.vn','member','hr') RETURNING id`);
      const [tech2] = await sql(`INSERT INTO niw_private.app_user(email,role,department_id)
        VALUES ('s0000003@rmit.edu.vn','member','tech') RETURNING id`);
      const [marcom] = await sql(`INSERT INTO niw_private.app_user(email,role,department_id)
        VALUES ('s0000004@rmit.edu.vn','member','marcom') RETURNING id`);
      await sql(`INSERT INTO niw_private.roster_member(user_id, semester_id, department_id, full_name)
        SELECT u.id,s.id,u.department_id,'Synthetic member' FROM niw_private.app_user u
        CROSS JOIN niw_private.semester s WHERE u.role='member' ON CONFLICT DO NOTHING`);
      assert.equal(await readCurrentMemberFee(sql, member.id), null);
      const first = await ensureMemberFee(sql, { userId: member.id, semesterId: "term-a" });
      assert.equal(first.amountVnd, 150000);
      assert.equal(first.amountVnd, MEMBER_FEE_VND);
      assert.equal(first.status, "unpaid");
      assert.equal(first.paidAt, null);
      assert.equal(first.transferRef, "NCTSEMA2026T00001");
      assert.deepEqual(await ensureMemberFee(sql, { userId: member.id, semesterId: "term-a" }), first);
      assert.deepEqual(await readCurrentMemberFee(sql, member.id), first);
      const next = await ensureMemberFee(sql, { userId: member.id, semesterId: "term-b" });
      const differentMember = await ensureMemberFee(sql, { userId: other.id, semesterId: "term-a" });
      const anotherTech = await ensureMemberFee(sql, { userId: tech2.id, semesterId: "term-a" });
      const marcomFee = await ensureMemberFee(sql, { userId: marcom.id, semesterId: "term-b" });
      assert.equal(next.transferRef, "NCTSEMC2027T00001");
      assert.equal(differentMember.transferRef, "NCTSEMA2026HR00001");
      assert.equal(anotherTech.transferRef, "NCTSEMA2026T00002");
      assert.equal(marcomFee.transferRef, "NCTSEMC2027M00001");
      const [tech3] = await sql(`INSERT INTO niw_private.app_user(email,role,department_id)
        VALUES ('s0000005@rmit.edu.vn','member','tech') RETURNING id`);
      await sql(`INSERT INTO niw_private.roster_member(user_id, semester_id, department_id, full_name)
        SELECT u.id,s.id,u.department_id,'Synthetic member' FROM niw_private.app_user u
        CROSS JOIN niw_private.semester s WHERE u.role='member' ON CONFLICT DO NOTHING`);
      const [sameA,sameB] = await Promise.all([
        ensureMemberFee(sql,{ userId:tech3.id,semesterId:"term-a" }),
        ensureMemberFee(sql,{ userId:tech3.id,semesterId:"term-a" }),
      ]);
      assert.equal(sameA.feeId,sameB.feeId);
      assert.equal(sameA.transferRef,sameB.transferRef);
      assert.notEqual(sameA.transferRef,anotherTech.transferRef);
      await sql("UPDATE niw_private.member_fee_reference_counter SET last_number=99999 WHERE semester_id='term-a' AND department_id='tech'");
      const [tech4] = await sql(`INSERT INTO niw_private.app_user(email,role,department_id)
        VALUES ('s0000006@rmit.edu.vn','member','tech') RETURNING id`);
      await sql(`INSERT INTO niw_private.roster_member(user_id, semester_id, department_id, full_name)
        SELECT u.id,s.id,u.department_id,'Synthetic member' FROM niw_private.app_user u
        CROSS JOIN niw_private.semester s WHERE u.role='member' ON CONFLICT DO NOTHING`);
      await assert.rejects(ensureMemberFee(sql,{userId:tech4.id,semesterId:"term-a"}), /exhausted/);
      // Dates may be edited later; the already assigned reference year stays fixed.
      await sql("UPDATE niw_private.semester SET starts='2028-02-01',ends='2028-05-31' WHERE id='term-a'");
      assert.equal((await configureFeeReferenceSeries(sql, {semesterId:"term-a",semesterCode:"A"})).reference_year, 2026);
      // The previous format stays valid for existing issued fee records.
      await sql(`INSERT INTO niw_private.member_fee(user_id,semester_id,transfer_ref)
        VALUES ($1,'term-a','NCT0123456789ABCDEFABCD')`, [marcom.id]);
      assert.equal((await ensureMemberFee(sql,{ userId: marcom.id, semesterId:"term-a" })).transferRef,"NCT0123456789ABCDEFABCD");
      assert.notEqual(first.feeId, next.feeId);
      assert.notEqual(first.transferRef, next.transferRef);
      assert.notEqual(first.transferRef, differentMember.transferRef);
      await assert.rejects(sql(`INSERT INTO niw_private.member_fee(user_id,semester_id,transfer_ref)
        VALUES ($1,'term-a','NCT00000000000000000000')`, [member.id]), { code: "23505" });
      await assert.rejects(sql(`INSERT INTO niw_private.member_fee(user_id,semester_id,transfer_ref)
        VALUES ($1,'term-b',$2)`, [other.id, first.transferRef]), { code: "23505" });
      // Simulate a later reconciler here; no production code marks a fee paid in this step.
      await sql("UPDATE niw_private.member_fee SET paid_at=now() WHERE id=$1", [first.feeId]);
      const paid = await readCurrentMemberFee(sql, member.id);
      assert.equal(paid.status, "paid");
      assert.ok(paid.paidAt);
      assert.deepEqual(await ensureMemberFee(sql, { userId: member.id, semesterId: "term-a" }), paid);
      await sql("UPDATE niw_private.semester SET is_current=false WHERE is_current");
      await sql("UPDATE niw_private.semester SET is_current=true WHERE id='term-b'");
      assert.deepEqual(await readCurrentMemberFee(sql, member.id), next);
      await sql("UPDATE niw_private.app_user SET active=false WHERE id=$1", [member.id]);
      assert.equal(await readCurrentMemberFee(sql, member.id), null);
      await assert.rejects(ensureMemberFee(sql, { userId: member.id, semesterId: "term-a" }), /active, provisioned/);
    } finally {
      await close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});
