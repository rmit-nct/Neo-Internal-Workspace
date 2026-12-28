// Routes of the demo sign-in. server.mjs uses them in place of authRoutes when demoAllowed() says so.
// They set the same req.staff as auth.mjs, so every role rule behind them works as with the normal sign-in.

import { sameOrigin } from "../../middleware/same-origin.mjs";
import { HttpError } from "../../shared/http-error.mjs";
import { DEMO_ACCOUNTS, demoRepository } from "./demo.repository.mjs";

const COOKIE = "niw_demo";
const cookieOptions = { httpOnly: true, sameSite: "strict", path: "/api/phase1" };
const LOCAL_NAMES = ["localhost", "127.0.0.1", "[::1]"];

const accountOf = (key) => (typeof key === "string" && Object.hasOwn(DEMO_ACCOUNTS, key) ? DEMO_ACCOUNTS[key] : null);
const chosen = (req) => new RegExp(`(?:^|;\\s*)${COOKIE}=([a-z]+)`).exec(req.headers.cookie ?? "")?.[1];

// A tunnel or another website's name that points at this computer arrives with a different host name.
function thisComputerOnly(req, res, next) {
  if (!LOCAL_NAMES.includes(req.hostname)) throw new HttpError("The demo sign-in works on this computer only.", 403);
  next();
}

export function demoRoutes(api, { sql }) {
  const accounts = demoRepository(sql);

  api.use(["/auth", "/staff", "/cv"], thisComputerOnly);
  api.use("/auth", sameOrigin);

  api.get("/sign-in-options", (req, res) => res.json({ demo: Object.keys(DEMO_ACCOUNTS) }));

  api.post("/auth/demo", async (req, res) => {
    const account = accountOf(req.body?.as);
    if (!account) throw new HttpError("Choose a demo account.", 400);
    await accounts.create(account);
    res.cookie(COOKIE, req.body.as, { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 * 1000 });
    res.sendStatus(204);
  });

  api.post("/auth/logout", (req, res) => {
    res.clearCookie(COOKIE, cookieOptions);
    res.sendStatus(204);
  });

  api.use(["/staff", "/cv"], async (req, res, next) => {
    const account = accountOf(chosen(req));
    const staff = account && (await accounts.find(account));
    if (!staff) throw new HttpError("Sign in required.", 401);
    req.staff = staff;
    next();
  });
}
