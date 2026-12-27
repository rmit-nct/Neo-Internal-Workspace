import { z } from "zod";

// GET /staff/retention: may the data of rejected applicants be deleted now, why not, and how many people it is.
export const retentionSchema = z.object({
  closed: z.boolean(),
  reasons: z.array(z.enum(["registrationNotEnded", "undecided", "resultsNotSent", "emailsUnconfirmed"])),
  eligible: z.number().int().nonnegative(),
});
export type Retention = z.output<typeof retentionSchema>;

// The answer to POST /staff/retention/delete-rejected.
export const deletedSchema = z.object({ deleted: z.number().int().nonnegative() });
