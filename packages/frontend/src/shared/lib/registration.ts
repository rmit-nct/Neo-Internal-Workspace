import { z } from "zod";
import { apiGet } from "@/shared/lib/api";
import { toVietnamDay } from "@/shared/lib/format";

// GET /api/phase1/semester: public. The landing page and the application form read the same answer the same way.
const semesterSchema = z.object({
  starts: z.string().nullable(),
  ends: z.string().nullable(),
  opens_at: z.string().optional(),
  closes_at: z.string().optional(),
  opened: z.boolean(),
  accepting: z.boolean(),
});
type Semester = z.output<typeof semesterSchema>;

export type Registration =
  | { phase: "open" }
  | { phase: "upcoming"; starts: string; ends: string }
  | { phase: "closed"; ended: string | null };

/** "upcoming" only when it opens by itself on that day. A semester that is switched off is closed. */
export function toRegistration({ starts, ends, opened, accepting, opens_at, closes_at }: Semester, now = new Date()): Registration {
  if (accepting) return { phase: "open" };
  const today = toVietnamDay(now.toISOString());
  if (opened && starts && ends && opens_at && now.getTime() < Date.parse(opens_at))
    return { phase: "upcoming", starts: toVietnamDay(opens_at), ends: closes_at ? toVietnamDay(new Date(Date.parse(closes_at) - 1).toISOString()) : ends };
  return { phase: "closed", ended: ends && today > ends ? ends : null };
}

export const getRegistration = (signal?: AbortSignal) => apiGet("/semester", semesterSchema, signal).then((s) => toRegistration(s));
