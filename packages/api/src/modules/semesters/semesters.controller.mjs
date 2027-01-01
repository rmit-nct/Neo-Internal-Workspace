// Reads the request, calls one service function, writes the answer. No rules and no SQL here.

import * as semesters from "./semesters.service.mjs";

export function semestersController(context) {
  return {
    async getSemester(req, res) {
      res.json(await semesters.getSemester(context));
    },
    async changeSemester(req, res) {
      res.json(await semesters.changeSemester(context, req.body));
    },
    async changeResultSettings(req, res) {
      res.json(await semesters.changeResultSettings(context, req.body));
    },
  };
}
