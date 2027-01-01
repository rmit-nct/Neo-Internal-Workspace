// Reads the request, calls one service function, writes the answer. No rules and no SQL here.
// `context` holds what the services need: sql, withTransaction, depts and sign (see server.mjs).

import { chooseSlot, getInterview } from "./applicant.service.mjs";
import * as bookings from "./bookings.service.mjs";
import { resolveConfirmation, sendConfirmations } from "./confirmations.service.mjs";
import { removalQuery } from "./interviews.dto.mjs";
import { getSchedule } from "./schedule.service.mjs";
import * as slots from "./slots.service.mjs";

export function interviewsController(context) {
  return {
    async getSchedule(req, res) {
      res.json(await getSchedule(context, req.staff));
    },
    async addSlot(req, res) {
      res.status(201).json(await slots.addSlot(context, req.staff, req.body));
    },
    async addManySlots(req, res) {
      res.status(201).json(await slots.addManySlots(context, req.body));
    },
    async changeSlot(req, res) {
      res.json(await slots.changeSlot(context, req.staff, req.params.id, req.body));
    },
    async setRooms(req, res) {
      res.json(await slots.setRooms(context, req.body));
    },
    async removeSlot(req, res) {
      await slots.removeSlot(context, req.params.id);
      res.sendStatus(204);
    },
    async setUnavailable(req, res) {
      const { id, department } = req.params;
      res.json(await slots.setDepartmentUnavailable(context, req.staff, id, department, req.body.unavailable));
    },
    async book(req, res) {
      res.json(await bookings.bookForPerson(context, req.staff, req.params.applicationId, req.body));
    },
    async removeBooking(req, res) {
      const { fromSlotId } = removalQuery(req.query); // here, because Express does not let a middleware replace req.query
      await bookings.removeBooking(context, req.params.applicationId, fromSlotId);
      res.sendStatus(204);
    },
    async setAttendance(req, res) {
      res.json(await bookings.setAttendance(context, req.staff, req.params.applicationId, req.body.attendance));
    },
    async sendConfirmations(req, res) {
      res.json(await sendConfirmations(context, req.body));
    },
    async resolveConfirmation(req, res) {
      res.json(await resolveConfirmation(context, req.staff, req.params.applicationId, req.body.sent));
    },
    async getInterview(req, res) {
      res.json(await getInterview(context, req.get("x-interview-token")));
    },
    async chooseSlot(req, res) {
      res.json(await chooseSlot(context, req.get("x-interview-token"), req.body));
    },
  };
}
