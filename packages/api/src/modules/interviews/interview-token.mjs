// The key in an applicant's personal link. It is made from the application id and a signature that only
// the server can make, so it is not stored anywhere, and the same person always gets the same link.
//
// Whoever builds the link: put the token after a # (https://.../interview#<token>), because browsers do not
// send that part to a server, so it does not end up in access logs. The page sends it in the
// X-Interview-Token header. Never log it.

import { timingSafeEqual } from "node:crypto";

const FORM = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([0-9a-f]{64})$/;
const signature = (sign, applicationId) => sign("interview-slot", applicationId);

/** `sign` is the one from the context (see server.mjs). */
export const interviewToken = (sign, applicationId) => `${applicationId}.${signature(sign, applicationId)}`;

/** The application id in a token, or null when the token is not one that interviewToken made. */
export function applicationIdFrom(sign, token) {
  const [, applicationId, sent] = FORM.exec(token ?? "") ?? [];
  if (!applicationId) return null;
  // Compare without revealing, through timing, how much of a guess was right. Both are 64 characters.
  return timingSafeEqual(Buffer.from(sent), Buffer.from(signature(sign, applicationId))) ? applicationId : null;
}
