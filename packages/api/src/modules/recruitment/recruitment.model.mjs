// The things the recruitment module works with, and their attributes. No code runs here: these are
// JSDoc types, so an editor can show what an object holds. The repositories return these shapes.

/** @typedef {"cv" | "interview"} Round */
/** @typedef {"tech" | "hr" | "marcom"} Department */

/**
 * The signed-in person, set on req.staff by auth.mjs.
 * @typedef {object} Staff
 * @property {string} id
 * @property {string} name        their RMIT email
 * @property {"admin" | "manager" | "member"} role
 * @property {Department | null} dept   null for Admin
 */

/**
 * One submitted application (table applications). `fields` holds the answers of the form.
 * @typedef {object} Application
 * @property {string} id
 * @property {string} term        the semester id
 * @property {string} email
 * @property {{fullName: string, choice1: string, choice2: string | null}} fields   and the other answers
 * @property {Date} verified      when it was submitted
 */

/**
 * One department's decision in one round (table application_decision).
 * @typedef {object} Decision
 * @property {string} id          the application id
 * @property {Round} round
 * @property {Department} department
 * @property {"approved" | "rejected" | null} status   null means still pending
 * @property {string | null} note
 * @property {string} decidedByRole   "admin" shows that Admin decided for the department
 * @property {Date} decidedAt
 */

/**
 * The result email of one application in one round (table result_delivery).
 * The row is saved before the email is sent (the claim). `sentAt` is filled in afterwards.
 * @typedef {object} Delivery
 * @property {string} id          the application id
 * @property {Round} round
 * @property {Date | null} sentAt
 */

/**
 * The current semester with its result dates (table semester).
 * @typedef {object} Semester
 * @property {string} id
 * @property {string} starts      registration opens, such as 2027-01-05
 * @property {string} ends
 * @property {boolean} opened
 * @property {Date | null} cvResultAt
 * @property {Date | null} interviewResultAt
 * @property {Partial<Record<Department, string>>} bookingLinks
 */

export const DEPARTMENTS = ["tech", "hr", "marcom"];
