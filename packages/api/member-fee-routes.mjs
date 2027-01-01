import { readCurrentMemberFee } from "./member-fee.mjs";
import { readFeePayment } from "./member-fee-payment.mjs";

// Mount after the shared /staff authentication middleware. No user identifier
// is accepted from the browser; it must come from a verified server-side actor.
export function memberFeeRoutes(api, { sql }) {
  api.get("/staff/member-fee", async (req, res) => {
    const actor = req.staff;
    if (!actor) return res.status(401).json({ error: "Sign in required." });
    const fee = await readCurrentMemberFee(sql, actor.id);
    // An absence is not an unpaid fee: the workspace stays usable.
    // A QR configuration failure must not hide the fee or prevent workspace use.
    let payment = null;
    try { payment = await readFeePayment(fee); }
    catch { console.warn("Member fee test QR generation failed."); }
    return res.json({ fee, demo: false, payment });
  });
}
