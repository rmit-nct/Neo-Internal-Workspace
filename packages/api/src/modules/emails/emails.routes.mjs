// The email templates and the signature, for Admin. server.mjs mounts these under /api/phase1. auth.mjs
// has already checked the sign-in and set req.staff.

import { limiter } from "../../middleware/rate-limit.mjs";
import { requireRole } from "../../middleware/require-role.mjs";
import { validate } from "../../middleware/validate.mjs";
import { emailsController } from "./emails.controller.mjs";
import { draftBody, signatureBody, templateBody, templateParams } from "./emails.dto.mjs";

const admin = requireRole(["admin"], "Admin access required.");

export function emailRoutes(api, context) {
  const controller = emailsController(context);
  const template = "/staff/emails/templates/:key";
  const known = validate(templateParams, "params");
  api.get("/staff/emails", admin, controller.getEmails);
  api.put("/staff/emails/signature", admin, validate(signatureBody), controller.changeSignature);
  api.put(template, admin, known, validate(templateBody), controller.changeTemplate);
  api.delete(template, admin, known, controller.resetTemplate);
  api.post(template + "/preview", admin, known, validate(draftBody), controller.previewEmail);
  // A test is a real email, so 5 in 15 minutes per person. What the checks above refuse does not count.
  api.post(template + "/test", admin, known, validate(draftBody), limiter(5), controller.sendTestEmail);
}
