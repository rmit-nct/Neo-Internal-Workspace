// Every recruitment address: the checks it needs, in order, then the controller function.
// server.mjs mounts these under /api/phase1. auth.mjs has already checked the sign-in for /staff and
// /cv and set req.staff.

import { limiter } from "../../middleware/rate-limit.mjs";
import { requireCronSecret } from "../../middleware/require-cron-secret.mjs";
import { requireRole } from "../../middleware/require-role.mjs";
import { validate } from "../../middleware/validate.mjs";
import { recruitmentController } from "./recruitment.controller.mjs";
import { applicationParams, cvLinkBody, decisionParams, deleteRejectedBody, releaseBody } from "./recruitment.dto.mjs";

const reviewer = requireRole(["admin", "manager"], "Reviewer access required.");
const admin = requireRole(["admin"], "Admin access required.");
const validId = validate(applicationParams, "params");

export function recruitmentRoutes(api, context) {
  const controller = recruitmentController(context);

  // Applications
  api.get("/staff/applications", reviewer, controller.listApplicants);
  api.get("/staff/applications/:id", reviewer, validId, controller.getApplicant);
  api.get("/staff/applications/:id/cv", reviewer, validId, controller.downloadCv);

  // The CV through a link that lives one minute: make the link, then open it.
  api.post("/staff/applications/:id/cv-link", reviewer, validId, validate(cvLinkBody), controller.createCvLink);
  api.get("/cv/:id", limiter(300), controller.checkCvLink, reviewer, controller.openCvLink);

  // Decisions. The body is checked in the service, after the access rules.
  api.put(
    "/staff/applications/:id/decisions/:round/:department",
    reviewer, validate(decisionParams, "params"), controller.saveDecision,
  );

  // Where the rounds stand. The dates themselves are in the semesters module.
  api.get("/staff/rounds", reviewer, controller.roundsStatus);
  api.get("/staff/overview", admin, controller.overview);

  // Deleting rejected applicants for good: look at the number first, then send it back to confirm.
  api.get("/staff/retention", admin, controller.retentionStatus);
  api.post("/staff/retention/delete-rejected", admin, validate(deleteRejectedBody), controller.deleteRejected);

  // Accepted applicants for Membership. Admin only: names and emails of people without an account yet.
  api.get("/staff/handoff/accepted", admin, controller.acceptedApplicants);

  // The external scheduler calls this one. It is not a staff address.
  api.post("/jobs/release-results", limiter(60), requireCronSecret, validate(releaseBody), controller.releaseResults);
}
