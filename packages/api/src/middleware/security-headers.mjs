// Middleware: security headers for every API answer, including the CV file.

export function securityHeaders(req, res, next) {
  res.set({
    // The browser must trust our Content-Type and not guess another one.
    "X-Content-Type-Options": "nosniff",
    // Never tell another site which address the person came from (a CV link holds a signature).
    "Referrer-Policy": "no-referrer",
    // Only our own pages may show an answer in a frame. Not DENY, so our pages can still frame a CV.
    "X-Frame-Options": "SAMEORIGIN",
  });
  next();
}
