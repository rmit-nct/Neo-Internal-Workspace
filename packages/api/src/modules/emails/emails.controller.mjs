// Reads the request, calls one service function, writes the answer. No rules and no SQL here.

import * as emails from "./emails.service.mjs";

export function emailsController(context) {
  return {
    async getEmails(req, res) {
      res.json(await emails.getEmails(context));
    },
    async changeTemplate(req, res) {
      res.json(await emails.changeTemplate(context, req.staff, req.params.key, req.body));
    },
    async resetTemplate(req, res) {
      res.json(await emails.resetTemplate(context, req.params.key));
    },
    async changeSignature(req, res) {
      res.json(await emails.changeSignature(context, req.staff, req.body));
    },
    async previewEmail(req, res) {
      res.json(await emails.previewEmail(context, req.params.key, req.body));
    },
    async sendTestEmail(req, res) {
      res.json(await emails.sendTestEmail(context, req.staff, req.params.key, req.body));
    },
  };
}
