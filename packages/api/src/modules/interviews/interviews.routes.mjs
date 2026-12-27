// Every interview address: the checks it needs, in order, then the controller function. server.mjs mounts
// these under /api/phase1. auth.mjs has already checked the sign-in for /staff and set req.staff.

import { limiter } from "../../middleware/rate-limit.mjs";
import { requireRole } from "../../middleware/require-role.mjs";
import { validate } from "../../middleware/validate.mjs";
import { interviewsController } from "./interviews.controller.mjs";
import {
  attendanceBody, bookingBody, bulkBody, confirmationsBody, personParams, resolveBody, roomsBody, slotBody, slotChanges, slotParams, unavailableBody,
} from "./interviews.dto.mjs";

const reviewer = requireRole(["admin", "manager"], "Reviewer access required.");
const admin = requireRole(["admin"], "Admin access required.");
const validSlot = validate(slotParams, "params");
const validPerson = validate(personParams, "params");

export function interviewRoutes(api, context) {
  const controller = interviewsController(context);

  // The schedule that all managers and Admin share
  api.get("/staff/interviews", reviewer, controller.getSchedule);
  api.post("/staff/interviews/slots", reviewer, validate(slotBody), controller.addSlot);
  api.post("/staff/interviews/slots/bulk", reviewer, validate(bulkBody), controller.addManySlots);
  api.patch("/staff/interviews/slots/:id", reviewer, validSlot, validate(slotChanges), controller.changeSlot);
  api.put("/staff/interviews/rooms", reviewer, validate(roomsBody), controller.setRooms);
  api.delete("/staff/interviews/slots/:id", reviewer, validSlot, controller.removeSlot);
  api.put(
    "/staff/interviews/slots/:id/unavailable/:department",
    reviewer, validSlot, validate(unavailableBody), controller.setUnavailable,
  );

  // Who is in which slot. PUT books a person or moves them.
  api.put("/staff/interviews/bookings/:applicationId", reviewer, validPerson, validate(bookingBody), controller.book);
  api.patch("/staff/interviews/bookings/:applicationId", reviewer, validPerson, validate(attendanceBody), controller.setAttendance);
  api.delete("/staff/interviews/bookings/:applicationId", reviewer, validPerson, controller.removeBooking);

  // The emails with the time and the room. Admin says what happened to one that is unconfirmed.
  api.post("/staff/interviews/confirmations", reviewer, validate(confirmationsBody), controller.sendConfirmations);
  api.put(
    "/staff/interviews/bookings/:applicationId/confirmation",
    admin, validPerson, validate(resolveBody), controller.resolveConfirmation,
  );

  // The applicant's own page. No account: the X-Interview-Token header says who it is, and the body is
  // checked in the service, after the token. Counted per network address, which a campus shares: when the
  // results go out, everyone there opens the page at the same time. The token cannot be guessed anyway.
  const applicantLimit = limiter(1000);
  api.get("/interview", applicantLimit, controller.getInterview);
  api.put("/interview/slot", applicantLimit, controller.chooseSlot);
}
