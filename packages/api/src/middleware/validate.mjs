// Middleware: runs a check from a dto file before the controller. The check throws an HttpError when
// something is wrong, and returns the clean value, which replaces the original.

/** `part` is "body", or "params" for the values in the address (such as :id). */
export function validate(check, part = "body") {
  return (req, res, next) => {
    req[part] = check(req[part]);
    next();
  };
}
