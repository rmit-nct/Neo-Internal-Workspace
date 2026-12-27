import { z } from "zod";

// POST /staff/interviews/confirmations answers with one outcome per person (confirmations.service.mjs). The order
// here is the order on the page: what needs a person to act comes first.
export const outcomes = [
  "sentButRemoved", "unconfirmed", "failed", "sentButMoved", "noRoom", "slotPassed", "noSlot", "unknown", "beingSent", "alreadySent", "sent",
] as const;
export type Outcome = (typeof outcomes)[number];

export const confirmationsSchema = z.object({
  results: z.array(z.object({ applicationId: z.string(), outcome: z.enum(outcomes) })),
});
export type ConfirmationResults = z.output<typeof confirmationsSchema>["results"];
