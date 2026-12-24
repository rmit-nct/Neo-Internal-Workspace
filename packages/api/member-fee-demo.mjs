// Legacy Basic Auth has no NIW user UUID. This explicit local-only fixture bridge
// is removed when the approved provisioned Auth middleware replaces Basic Auth.
export const FEE_DEMO_ACCOUNTS = Object.freeze({
  "tech-member": { email: "s0000001@rmit.edu.vn", department: "tech", paid: false },
  "hr-member": { email: "s0000002@rmit.edu.vn", department: "hr", paid: true },
});

export function feeDemoEnabled() {
  return process.env.NIW_FEE_DEMO === "1" && process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL;
}
