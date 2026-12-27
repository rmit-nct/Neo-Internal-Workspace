import { z } from "zod";

// GET and PATCH /staff/semester: everything Admin sets for the current semester.
// A day is text such as "2027-01-05". A moment is an ISO text such as "2027-01-05T02:00:00.000Z" (UTC).
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const moment = z.string().refine((value) => !Number.isNaN(Date.parse(value))).nullable();
const link = z.string().optional();

export const semesterSchema = z.object({
  id: z.string(),
  starts: day,
  ends: day, // the last day of registration, which still counts in full
  opened: z.boolean(),
  semesterStart: day.nullable(),
  cvResultAt: moment,
  interviewResultAt: moment,
  bookingLinks: z.object({ tech: link, hr: link, marcom: link }),
  milestones: z.object({ kickstartAt: moment, midtermShowcaseAt: moment, demoDayAt: moment }),
  firstMeeting: z.object({ at: moment, room: z.string().nullable(), agenda: z.string().nullable() }),
});
export type Semester = z.output<typeof semesterSchema>;

/** What a save sends: only the fields that changed. null clears a value. */
export type SemesterChange = {
  starts?: string;
  ends?: string;
  opened?: boolean;
  semesterStart?: string | null;
  cvResultAt?: string | null;
  interviewResultAt?: string | null;
  bookingLinks?: Record<string, string | null>;
  milestones?: Record<string, string | null>;
  firstMeeting?: Record<string, string | null>;
};
