// Reading applications: the list, one record, and the CV through a short-lived signed link.

import { timingSafeEqual } from "node:crypto";
import { reject } from "../../shared/http-error.mjs";
import { findApplication, findChoices, findCv, listApplications } from "./applicants.repository.mjs";
import { reviewViews } from "./decisions.service.mjs";
import { isApplicationId, isDisposition } from "./recruitment.dto.mjs";
import { visibleScope } from "./recruitment.policy.mjs";

/** Most rows one list response carries. The page shows a note when `total` is larger. */
export const LIST_LIMIT = 200;

// Kept for older clients. The decisions next to it are the real state.
const LEGACY_STATUS = "Pending review";

// A CV link lives 60 seconds. The variable exists so a test can make a link that has already expired.
const linkLifetimeMs = () => Number(process.env.NIW_CV_LINK_SECONDS ?? 60) * 1000;

export async function listApplicants({ sql, depts }, staff) {
  const rows = await listApplications(sql, visibleScope(staff, depts), LIST_LIMIT);
  const views = await reviewViews(sql, depts, staff, rows);
  return {
    total: rows[0]?.total ?? 0,
    items: rows.map(({ total, verified, ...row }) => ({
      ...row,
      submittedAt: verified,
      status: LEGACY_STATUS,
      ...views.get(row.id),
    })),
  };
}

export async function getApplicant({ sql, depts }, staff, id) {
  const application = await findApplication(sql, id, visibleScope(staff, depts));
  if (!application) reject("Unknown application.", 404);
  const { choice1, choice2 } = application.fields;
  const views = await reviewViews(sql, depts, staff, [{ id: application.id, choice1, choice2 }], { notes: true });
  return { ...application, status: LEGACY_STATUS, ...views.get(application.id) };
}

export async function getCv({ sql, depts }, staff, id) {
  const cv = await findCv(sql, id, visibleScope(staff, depts));
  if (!cv) reject("Unknown application.", 404);
  return cv;
}

// The signature covers the application, the expiry and the use, so none of them can be changed.
const signLink = (sign, id, expires, disposition) => sign("cv-link", `${id}|${expires}|${disposition}`);

export async function createCvLink({ sql, depts, sign }, staff, id, disposition) {
  const application = await findChoices(sql, id, visibleScope(staff, depts));
  if (!application) reject("Unknown application.", 404);
  const expires = Date.now() + linkLifetimeMs();
  const signature = signLink(sign, application.id, expires, disposition);
  return {
    url: `/api/phase1/cv/${application.id}?exp=${expires}&d=${disposition}&sig=${signature}`,
    expiresAt: new Date(expires).toISOString(),
  };
}

/** Checks the values in a CV link: made by this server, unchanged, and not expired. */
export function checkCvLink({ sign }, id, { exp, d, sig }) {
  const expected = signLink(sign, id, exp, d);
  const genuine =
    typeof sig === "string" &&
    sig.length === expected.length &&
    timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!genuine || !isDisposition(d) || !isApplicationId(id)) reject("Invalid link.", 403);
  if (!(Number(exp) > Date.now())) reject("This link has expired.", 410);
}
