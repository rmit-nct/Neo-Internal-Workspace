import { z } from "zod";

// The roster API's JSON (packages/api/roster.mjs), checked before any screen uses it.
// If the server's shape changes, parsing fails loudly instead of showing blank cells.
const department = z.enum(["tech", "hr", "marcom"]);

const memberSchema = z.object({
  id: z.string().min(1),
  fullName: z.string(),
  email: z.string(),
  dept: department,
  role: z.enum(["admin", "manager", "member"]),
  /** "pending": on the roster, but the sign-in account does not exist yet. */
  status: z.enum(["active", "pending", "inactive"]),
});

export const memberListSchema = z.object({ items: z.array(memberSchema) });

// One line of an uploaded file. `dept` is whatever the file says, so it can be a wrong word.
const previewRowSchema = z.object({
  row: z.number().int().positive(),
  fullName: z.string(),
  email: z.string(),
  dept: z.string(),
  status: z.enum(["new", "existing", "error"]),
  error: z.enum(["columns", "name", "email", "department", "duplicate", "scope", "otherDepartment"]).nullable(),
});

export const importPreviewSchema = z.object({ rows: z.array(previewRowSchema) });
export const importResultSchema = z.object({ added: z.number().int().nonnegative() });

export type Member = z.output<typeof memberSchema>;
export type MemberStatus = Member["status"];
export type PreviewRow = z.output<typeof previewRowSchema>;
