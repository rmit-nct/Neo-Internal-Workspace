// Middleware: only lets the given roles through. Runs after the sign-in, which sets req.staff.
// Which records a manager may open is a different question: see the module's policy file.

import { HttpError } from "../shared/http-error.mjs";

/** Example: requireRole(["admin"], "Admin access required.") */
export function requireRole(roles, message) {
  return (req, res, next) => {
    if (!roles.includes(req.staff.role)) throw new HttpError(message, 403);
    next();
  };
}
