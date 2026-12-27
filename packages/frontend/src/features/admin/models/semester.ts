import { z } from "zod";

// GET and PATCH /staff/semester: what the settings page shows of the current semester. The server sends more
// (milestones, first meeting, first day of the semester). Admin does not set those here, so they are left out.
// A day is text such as "2027-01-05". A moment is an ISO text such as "2027-01-05T02:00:00.000Z" (UTC).
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const moment = z.string().refine((value) => !Number.isNaN(Date.parse(value))).nullable();

export const semesterSchema = z.object({
  id: z.string(),
  starts: day,
  ends: day, // the last day of registration, which still counts in full
  opened: z.boolean(),
  cvResultAt: moment,
  slotDeadlineAt: moment, // until then applicants choose and change their interview slot
  interviewResultAt: moment,
});
export type Semester = z.output<typeof semesterSchema>;

/** What a save sends: only the fields that changed. null clears a value. */
export type SemesterChange = {
  starts?: string;
  ends?: string;
  opened?: boolean;
  cvResultAt?: string | null;
  slotDeadlineAt?: string | null;
  interviewResultAt?: string | null;
};
