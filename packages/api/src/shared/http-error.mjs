// An error with an HTTP status. Any layer may throw it. The error handler in server.mjs answers with
// that status and { error: message }, so the message must be safe to show to the person.

export class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

/** Stop here and answer with this message and status. */
export function reject(message, status = 400) {
  throw new HttpError(message, status);
}
