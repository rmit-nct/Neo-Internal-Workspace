import { createHash, timingSafeEqual } from "node:crypto";
import { readTestPaymentConfig, readTestWebhookKey } from "./member-fee-payment.mjs";

const referencePattern = /(?:^|[^A-Z0-9])(NCTSEM[ABC][0-9]{4}(?:HR|T|M)[0-9]{5}|NCT[0-9A-F]{20})(?=$|[^A-Z0-9])/g;

export function extractTransferReference(content) {
  const refs = new Set([...content.toUpperCase().matchAll(referencePattern)].map(match => match[1]));
  return refs.size === 1 ? [...refs][0] : null;
}

const digest = value => createHash("sha256").update(value).digest();
export function authorizedWebhook(header, key) {
  return typeof header === "string" && timingSafeEqual(digest(header), digest(`Apikey ${key}`));
}

function validEvent(event) {
  return event && Number.isSafeInteger(event.id) && event.id > 0 &&
    Number.isSafeInteger(event.transferAmount) && event.transferAmount > 0 && event.transferAmount <= 2147483647 &&
    typeof event.gateway === "string" && typeof event.accountNumber === "string" &&
    (event.subAccount == null || typeof event.subAccount === "string") &&
    typeof event.referenceCode === "string" && typeof event.content === "string" && event.content.length <= 1000 &&
    ["in", "out"].includes(event.transferType);
}

// The receipt claim and paid_at transition share one SQL statement/transaction.
// The candidate row lock serializes distinct payments for the same fee; the
// transaction ID constraint serializes duplicate deliveries, including retries.
async function reconcile(sql, event, config) {
  const transferRef = extractTransferReference(event.content);
  const destinationMatches = event.gateway.toUpperCase() === config.bankName.toUpperCase() &&
    event.accountNumber === config.account && event.subAccount === config.va;
  const reason = !event.referenceCode.startsWith("SB") ? "non_sandbox" :
    !destinationMatches ? "wrong_destination" : event.transferType !== "in" ? "not_income" :
    !transferRef ? "invalid_reference" : "no_matching_unpaid_fee";
  const eligible = reason === "no_matching_unpaid_fee";
  const [result] = await sql(`WITH candidate AS MATERIALIZED (
      SELECT id FROM niw_private.member_fee
      WHERE $5::boolean AND transfer_ref=$3::text AND amount_vnd=$2::integer AND paid_at IS NULL
      FOR UPDATE
    ), receipt AS (
      INSERT INTO niw_private.member_fee_sepay_event(transaction_id,amount_vnd,transfer_ref,outcome,fee_id)
      SELECT $1::bigint,$2::integer,$3::text,
        CASE WHEN candidate.id IS NOT NULL THEN 'matched' ELSE $4::text END,candidate.id
      FROM (SELECT 1) AS event LEFT JOIN candidate ON true
      ON CONFLICT DO NOTHING RETURNING fee_id,outcome
    ), updated AS (
      UPDATE niw_private.member_fee f SET paid_at=now()
      FROM receipt r WHERE f.id=r.fee_id AND f.paid_at IS NULL RETURNING f.id
    ) SELECT (SELECT outcome FROM receipt) AS outcome, (SELECT count(*)::integer FROM updated) AS updated`,
    [event.id, event.transferAmount, transferRef, reason, eligible]);
  return result.outcome ?? "duplicate";
}

export function memberFeeWebhookRoutes(api, { sql }) {
  // Not a /staff route: authenticate SePay itself, never accept a browser actor.
  api.post("/webhooks/sepay/member-fee", async (req, res) => {
    const config = readTestPaymentConfig();
    const key = readTestWebhookKey();
    if (!config || !key) return res.status(503).json({ success: false });
    if (!authorizedWebhook(req.get("authorization"), key)) return res.status(401).json({ success: false });
    if (!validEvent(req.body)) return res.status(400).json({ success: false });
    await reconcile(sql, req.body, config);
    // ACK valid authenticated deliveries, including ignored or replayed events.
    // Database failures propagate as 500 so SePay can retry safely.
    return res.json({ success: true });
  });
}
