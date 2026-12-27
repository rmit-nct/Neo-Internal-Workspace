import { z } from "zod";

// GET /staff/interviews: the one schedule that all managers and Admin share, and who is still without a slot.

/** The departments that interview, in the order the app always shows them. */
export const departments = ["tech", "hr", "marcom"] as const;
const departmentSchema = z.enum(departments);
export type Department = (typeof departments)[number];

export const attendances = ["unknown", "present", "absent"] as const;
export type Attendance = (typeof attendances)[number];

const personSchema = z.object({
  applicationId: z.string(),
  name: z.string(),
  sid: z.string(),
  departments: z.array(departmentSchema),
  /** Whether this reviewer may open the person's application. */
  canOpen: z.boolean(),
});

const bookingSchema = personSchema.extend({
  attendance: z.enum(attendances),
  bookedBy: z.enum(["staff", "applicant"]),
  mailSentAt: z.string().nullable(),
  mailNeedsUpdate: z.boolean(),
  mailUnconfirmed: z.boolean(),
});

const slotSchema = z.object({
  id: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  room: z.string().nullable(),
  note: z.string().nullable(),
  /** A backup slot. Applicants never see it: only staff give it out. */
  extra: z.boolean(),
  unavailable: z.array(departmentSchema),
  booking: bookingSchema.nullable(),
});

const waitingSchema = personSchema.extend({
  /** The email with the personal link went out. Before that the person cannot be booked. */
  cvResultSent: z.boolean(),
  freeSlots: z.number().int(),
  freeBackupSlots: z.number().int(),
});

export const scheduleSchema = z.object({
  slotDeadlineAt: z.string().nullable(),
  deadlinePassed: z.boolean(),
  slots: z.array(slotSchema),
  waiting: z.array(waitingSchema),
});

export type Schedule = z.output<typeof scheduleSchema>;
export type Slot = z.output<typeof slotSchema>;
export type Booking = z.output<typeof bookingSchema>;
export type BookedSlot = Slot & { booking: Booking };
export type WaitingPerson = z.output<typeof waitingSchema>;
export type Person = z.output<typeof personSchema>;
