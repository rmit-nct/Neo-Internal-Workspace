// Local development only: one synthetic accepted applicant, so Membership can build the provisioning
// step before real interviews exist. Prints the application ID and the department.
//
//   node packages/api/seed-sample-accepted.mjs        (stop the local server first: PGlite allows one process)
//
// The record is obviously fake (example.com is not used: the application email column must look like a
// student email, so it is s9999901@rmit.edu.vn, a number that belongs to no student).
import { pathToFileURL } from "node:url";
import { PDFDocument } from "pdf-lib";
import { connect, live } from "./database.mjs";

// Fixed, so Membership can code against the same ID on every machine.
export const SAMPLE_APPLICATION_ID = "00000000-0000-4000-8000-0000000000a1";
const EMAIL = "s9999901@rmit.edu.vn";
const REVIEWER = "s9999900@rmit.edu.vn";

export async function seedSampleAccepted() {
  if (live || process.env.DATABASE_URL) throw Error("The sample accepted applicant is for local PGlite only.");
  const { sql, close } = await connect();
  try {
    const [semester] = await sql("SELECT id FROM niw_private.semester WHERE is_current");
    if (!semester) throw Error("No current semester. Run bun run db:seed:dev first.");
    const [existing] = await sql("SELECT id FROM niw_private.applications WHERE term=$1 AND email=$2", [semester.id, EMAIL]);
    if (existing) return { applicationId: existing.id, semesterId: semester.id, department: "tech", reused: true };

    await sql(
      `INSERT INTO niw_private.app_user(email, role, department_id, active) VALUES ($1,'admin',NULL,false)
       ON CONFLICT (email) DO NOTHING`,
      [REVIEWER],
    );
    const [reviewer] = await sql("SELECT id FROM niw_private.app_user WHERE email=$1", [REVIEWER]);
    const pdf = await PDFDocument.create();
    pdf.addPage().drawText("NCT staging | synthetic accepted applicant");
    const id = SAMPLE_APPLICATION_ID;
    const fields = {
      fullName: "Nguyễn Văn Mẫu", dateOfBirth: "2006-01-01", phone: "0900000099", school: "SSET",
      major: "Software Engineering", semester: "2", choice1: "technology", choice2: "",
      motivation: "Sample record for the member handoff.", expectations: "Sample record.", cvName: "sample.pdf",
    };
    await sql("INSERT INTO niw_private.applications(id, term, email, fields, cv) VALUES ($1,$2,$3,$4::jsonb,$5)",
      [id, semester.id, EMAIL, JSON.stringify(fields), Buffer.from(await pdf.save())]);
    for (const round of ["cv", "interview"])
      await sql(
        `INSERT INTO niw_private.application_decision(application_id, round, department_id, status, decided_by, decided_by_role)
         VALUES ($1,$2,'tech','approved',$3,'admin')`, [id, round, reviewer.id]);
    for (const [round, outcome] of [["cv", "pass"], ["interview", "accept"]])
      await sql(
        `INSERT INTO niw_private.result_delivery(application_id, round, outcome, department_id, sent_at)
         VALUES ($1,$2,$3,$4, now())`, [id, round, outcome, round === "interview" ? "tech" : null]);
    return { applicationId: id, semesterId: semester.id, department: "tech", reused: false };
  } finally {
    await close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const r = await seedSampleAccepted();
  console.log(`${r.reused ? "Already there" : "Created"}: application ${r.applicationId}, semester ${r.semesterId}, department ${r.department}`);
}
