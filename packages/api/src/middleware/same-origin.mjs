// Middleware: refuses a change (POST, PUT, PATCH, DELETE) that another website makes a browser send.
// Browsers add the Sec-Fetch-Site header themselves and a page cannot fake it. Clients that are not
// browsers do not send it and pass, as in auth.mjs. The sign-in check still applies to everyone.

import { HttpError } from "../shared/http-error.mjs";

const READ_ONLY = ["GET", "HEAD", "OPTIONS"];

export function sameOrigin(req, res, next) {
  if (!READ_ONLY.includes(req.method) && req.get("sec-fetch-site") === "cross-site")
    throw new HttpError("Cross-site request refused.", 403);
  next();
}
