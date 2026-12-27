// The semester settings, for Admin. server.mjs mounts these under /api/phase1. auth.mjs has already
// checked the sign-in and set req.staff. PUT /staff/semester (registration only) is in server.mjs.

import { requireRole } from "../../middleware/require-role.mjs";
import { validate } from "../../middleware/validate.mjs";
import { semestersController } from "./semesters.controller.mjs";
import { resultSettingsBody, semesterBody } from "./semesters.dto.mjs";

const admin = requireRole(["admin"], "Admin access required.");

export function semesterRoutes(api, context) {
  const controller = semestersController(context);
  api.get("/staff/semester", admin, controller.getSemester);
  api.patch("/staff/semester", admin, validate(semesterBody), controller.changeSemester);
  api.patch("/staff/semester/results", admin, validate(resultSettingsBody), controller.changeResultSettings);
}
