// Middleware: gives every request an id, sends it back as X-Request-Id, and writes it in the error log.
// When someone reports a problem, that id finds the matching line in the log.

import { randomUUID } from "node:crypto";

export function requestId(req, res, next) {
  req.id = randomUUID();
  res.set("X-Request-Id", req.id);
  next();
}

/**
 * Logs unexpected errors, then passes them on to the error handler in server.mjs, which answers.
 * Expected errors carry a status (such as 404) and are not logged.
 * Personal data stays out of the log: no body, no query (it holds link signatures), and no error
 * message, because a database message can repeat a value such as an email.
 */
export function logUnexpectedErrors(err, req, res, next) {
  const expected = (err.status && err.status < 500) || err.name === "MulterError";
  if (!expected)
    console.error("Request failed", {
      requestId: req.id,
      method: req.method,
      path: req.path,
      error: err.name,
      code: err.code,
      at: String(err.stack).split("\n").filter((line) => /^\s+at /.test(line)).slice(0, 3).map((line) => line.trim()),
    });
  next(err);
}
