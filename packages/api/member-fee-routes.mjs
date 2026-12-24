import { readCurrentMemberFee } from "./member-fee.mjs";
import { FEE_DEMO_ACCOUNTS, feeDemoEnabled } from "./member-fee-demo.mjs";

// Mount after the shared /staff authentication middleware. No user identifier
// is accepted from the browser; it must come from a verified server-side actor.
export function memberFeeRoutes(api, { sql }) {
  api.get("/staff/member-fee", async (req, res) => {
    const actor = req.staff;
    if (!actor) return res.status(401).json({ error: "Sign in required." });
    let userId = actor.id;
    let demo = false;
    if (!userId && feeDemoEnabled() && actor.role === "member" && Object.hasOwn(FEE_DEMO_ACCOUNTS, actor.name)) {
      const fixture = FEE_DEMO_ACCOUNTS[actor.name];
      const [user] = await sql(`SELECT id FROM niw_private.app_user
        WHERE active AND role='member' AND email=$1 AND department_id=$2`, [fixture.email, actor.dept]);
      userId = user?.id;
      demo = Boolean(userId);
    }
    const fee = userId ? await readCurrentMemberFee(sql, userId) : null;
    // An absence is not an unpaid fee: the workspace stays usable.
    return res.json({ fee, demo });
  });
}
