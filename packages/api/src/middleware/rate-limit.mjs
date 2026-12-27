// Middleware: limits how many requests one person can make in 15 minutes.
// After the sign-in it counts per account, so people who share one address (campus Wi-Fi) do not use up
// each other's requests. Before the sign-in only the network address is known, so it counts per address.

import { ipKeyGenerator, rateLimit } from "express-rate-limit";

export const limiter = (limit) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Try again later." },
    // ipKeyGenerator groups IPv6 addresses, because one person can have very many of them.
    keyGenerator: (req) => (req.staff ? "user:" + req.staff.id : ipKeyGenerator(req.ip)),
  });
