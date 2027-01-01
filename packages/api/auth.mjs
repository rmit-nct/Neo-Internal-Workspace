const lifetime = 72 * 60 * 60 * 1000;

// Evaluated at each authorization decision using the provider session's original creation time.
export function sessionAllowed(active, sessionExists, started, now, providerEnd) {
  return active === true && sessionExists === true && started <= now &&
    now - started < lifetime && (providerEnd === null || now < providerEnd);
}

function fail(status, message) {
  throw Object.assign(Error(message), { status });
}

async function provider(path, { body, token, method = "POST" } = {}) {
  const url = process.env.SUPABASE_URL;
  const apikey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !apikey) fail(503, "Member authentication is unavailable.");
  const endpoint = new URL("/auth/v1/" + path, url);
  if (endpoint.protocol !== "https:") fail(503, "Configure an HTTPS Supabase URL.");
  const result = await fetch(endpoint, {
    method, redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { apikey, "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
    body: body && JSON.stringify(body),
  });
  if (!result.ok) fail(result.status === 429 ? 429 : result.status >= 500 ? 503 : 401,
    "Authentication failed. Please try again.");
  return result;
}

const cookies = { httpOnly: true, sameSite: "strict", path: "/api/phase1",
  secure: process.env.NODE_ENV === "production" };

function cookie(req, name) {
  return (req.headers.cookie || "").split(/;\s*/).find(pair => pair.startsWith(name + "="))?.slice(name.length + 1);
}

function claims(token) {
  try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()); }
  catch { fail(401, "Sign in required."); }
}

export function authRoutes(api, { sql, limiter }) {
  async function identity(token) {
    if (!token) fail(401, "Sign in required.");
    // Auth validates this exact JWT before any decoded claim is used for access.
    const user = await (await provider("user", { method: "GET", token })).json();
    const payload = claims(token);
    if (!user.id || user.id !== payload.sub || !(Date.now() < payload.exp * 1000))
      fail(401, "Sign in required.");
    const [row] = await sql(`SELECT u.id, u.email AS name, u.role, u.department_id AS dept, u.active,
      s.created_at IS NOT NULL AS session, s.created_at, s.not_after, statement_timestamp() AS checked_at FROM niw_private.app_user u
      LEFT JOIN LATERAL niw_private.session_bounds(u.auth_user_id, $2) s ON true
      WHERE u.auth_user_id=$1 AND u.email=$3`, [user.id, payload.session_id, user.email]);
    if (!row || !sessionAllowed(row.active, Boolean(row.session), Date.parse(row.created_at),
      Date.parse(row.checked_at), row.not_after === null ? null : Date.parse(row.not_after))) fail(401, "Sign in required.");
    return { id: row.id, name: row.name, role: row.role, dept: row.dept };
  }

  function setCookies(res, tokens) {
    res.cookie("niw_access", tokens.access_token, cookies);
    res.cookie("niw_refresh", tokens.refresh_token, cookies);
  }

  async function currentTokens(req) {
    const access = cookie(req, "niw_access");
    if (!access) fail(401, "Sign in required.");
    const original = claims(access);
    if (original.exp * 1000 > Date.now()) return { access_token: access };
    const refreshed = await (await provider("token?grant_type=refresh_token", {
      body: { refresh_token: cookie(req, "niw_refresh") },
    })).json();
    const next = claims(refreshed.access_token);
    if (next.session_id !== original.session_id || next.sub !== original.sub) fail(401, "Sign in required.");
    return refreshed;
  }

  api.use("/auth", limiter(40), (req, res, next) => {
    if (!req.is("application/json") || req.headers["sec-fetch-site"] === "cross-site")
      return res.sendStatus(403);
    next();
  });

  async function provisioned(email) {
    if (typeof email !== "string") fail(400, "Enter your RMIT student email.");
    const normalized = email.trim().toLowerCase();
    if (!/^s\d{7}@rmit\.edu\.vn$/.test(normalized)) fail(400, "Enter your RMIT student email.");
    const [user] = await sql("SELECT email FROM niw_private.app_user WHERE email=$1 AND active AND auth_user_id IS NOT NULL", [normalized]);
    return user?.email;
  }
  api.post("/auth/otp", async (req, res) => {
    const email = await provisioned(req.body?.email);
    if (email) await provider("otp", { body: { email, create_user: false } });
    res.sendStatus(202);
  });
  api.post("/auth/verify", async (req, res) => {
    const email = await provisioned(req.body?.email);
    const code = req.body?.code;
    if (!email || typeof code !== "string" || !/^\d{6,10}$/.test(code)) fail(401, "Invalid or expired code.");
    const tokens = await (await provider("verify", { body: { email, token: code, type: "email" } })).json();
    const staff = await identity(tokens.access_token);
    if (staff.name !== email) fail(401, "Sign in required.");
    setCookies(res, tokens);
    res.json(staff);
  });
  api.post("/auth/logout", async (req, res) => {
    try {
      const tokens = await currentTokens(req);
      await provider("logout?scope=local", { token: tokens.access_token });
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    for (const name of ["niw_access", "niw_refresh"]) res.clearCookie(name, cookies);
    res.sendStatus(204);
  });
  api.use(["/staff", "/cv"], limiter(200), async (req, res, next) => {
    const tokens = await currentTokens(req);
    req.staff = await identity(tokens.access_token);
    if (tokens.refresh_token) setCookies(res, tokens);
    next();
  });
}
