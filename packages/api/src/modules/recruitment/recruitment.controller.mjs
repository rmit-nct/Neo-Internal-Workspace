// Reads the request, calls one service function, writes the answer. No rules and no SQL here.
// `context` holds what the services need: sql, withTransaction, depts and sign (see server.mjs).

import * as applicants from "./applicants.service.mjs";
import { saveDecision } from "./decisions.service.mjs";
import { currentHandoff } from "./handoff.service.mjs";
import { getOverview } from "./overview.service.mjs";
import { releaseRounds } from "./release.service.mjs";
import * as results from "./results.service.mjs";
import { deleteRejected, retentionStatus } from "./retention.service.mjs";

const sendPdf = (res, file, disposition) =>
  res
    .set({ "Content-Type": "application/pdf", "Content-Disposition": `${disposition}; filename="cv.pdf"` })
    .send(file);

export function recruitmentController(context) {
  return {
    async listApplicants(req, res) {
      res.json(await applicants.listApplicants(context, req.staff));
    },
    async getApplicant(req, res) {
      res.json(await applicants.getApplicant(context, req.staff, req.params.id));
    },
    async downloadCv(req, res) {
      sendPdf(res, await applicants.getCv(context, req.staff, req.params.id), "attachment");
    },
    async createCvLink(req, res) {
      res.json(await applicants.createCvLink(context, req.staff, req.params.id, req.body.disposition));
    },
    checkCvLink(req, res, next) {
      applicants.checkCvLink(context, req.params.id, req.query);
      next();
    },
    async openCvLink(req, res) {
      sendPdf(res, await applicants.getCv(context, req.staff, req.params.id), req.query.d);
    },
    async saveDecision(req, res) {
      res.json(await saveDecision(context, req.staff, req.params, req.body));
    },
    async roundsStatus(req, res) {
      res.json(await results.roundsStatus(context, req.staff));
    },
    async overview(req, res) {
      res.json(await getOverview(context));
    },
    async retentionStatus(req, res) {
      res.json(await retentionStatus(context));
    },
    async deleteRejected(req, res) {
      const result = await deleteRejected(context, req.body.expected);
      // Who deleted how many, and when. Nothing personal: there is no audit table yet.
      console.log("Deleted rejected applicants", { requestId: req.id, userId: req.staff.id, deleted: result.deleted });
      res.json(result);
    },
    async acceptedApplicants(req, res) {
      res.json(await currentHandoff(context));
    },
    async releaseResults(req, res) {
      res.json({ results: await releaseRounds(context, req.body.rounds) });
    },
  };
}
