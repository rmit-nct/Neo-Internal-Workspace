// The semester and its attributes. No code runs here: this is a JSDoc type, so an editor can show what
// the object holds. The repository returns this shape. Days are text ("2027-01-05"), moments are Dates.

/** @typedef {import("../recruitment/recruitment.model.mjs").Department} Department */

/**
 * One semester with everything Admin configures (table semester).
 * @typedef {object} Semester
 * @property {string} id
 * @property {string | null} semesterStart
 * @property {string} starts      the first day of registration
 * @property {string} ends        the last day of registration, which still counts
 * @property {boolean} opened     Admin's switch: registration needs this and a day from starts to ends
 * @property {Date | null} cvResultAt
 * @property {Date | null} slotDeadlineAt     until then applicants choose and change their interview slot
 * @property {Date | null} interviewResultAt
 * @property {Partial<Record<Department, string>>} bookingLinks
 * @property {{kickstartAt: Date | null, midtermShowcaseAt: Date | null, demoDayAt: Date | null}} milestones
 * @property {{at: string | null, room: string | null, agenda: string | null}} firstMeeting
 */

export {};
