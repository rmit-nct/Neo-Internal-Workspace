import { endOfVietnamDay, fromVietnamInput, toVietnamInput } from "@/shared/lib/vietnam-time";
import type { Semester, SemesterChange } from "./semester";

// The two sections of the settings page that have dates, as pure functions: what the fields show, what is wrong with them,
// and what a save sends. The checks repeat the server's rules (packages/api/src/modules/semesters) so a mistake
// shows before saving. The server checks everything again.
//
// Every field holds text while it is edited: a day is "2027-01-05", a moment is "2027-01-05T09:00" in Vietnam
// time, the registration switch is "true" or "false", and an empty field is "".

export type Values = Record<string, string>;
export type SectionName = "registration" | "results";

export type FieldErrorCode =
  | "required" | "incomplete" | "dateMissing" | "timeMissing" | "year" | "notBefore" | "notAfter" | "mustBeAfter"
  | "mustBeBefore" | "endsAfterCvResult" | "cvBeforeRegistrationEnds" | "deadlineAfterFirstSlot" | "resultBeforeLastSlot"
  | "refused";
/** `other` is the field this one does not fit with, and `date` is that field's day or moment. */
export type FieldError = { code: FieldErrorCode; other?: string; date?: string };
export type Errors = Record<string, FieldError>;

type Section = {
  read: (semester: Semester) => Values;
  /** `values` is everything the section shows now; `semester` is what is saved. */
  check: (values: Values, semester: Semester) => Errors;
  toChange: (changed: Values) => SemesterChange;
};

/** Stands for a date or time that is only partly typed. The browser reports that as empty, which would clear it. */
export const INCOMPLETE = "?";

export const splitMoment = (value: string): [date: string, time: string] => {
  const [date = "", time = ""] = value.split("T");
  return [date, time];
};
export const joinMoment = (date: string, time: string) => (date || time ? `${date}T${time}` : "");

const milliseconds = (moment: string) => new Date(fromVietnamInput(moment)).getTime();
const momentOrNull = (value: string) => (value ? fromVietnamInput(value) : null);
const mapValues = <T>(values: Values, change: (value: string) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, change(value)]));

function checkDay(value: string): FieldError | null {
  if (value === INCOMPLETE) return { code: "incomplete" };
  return value && !value.startsWith("2") ? { code: "year" } : null; // a year such as 0027 while typing
}

function checkMoment(value: string): FieldError | null {
  if (!value) return null;
  const [date, time] = splitMoment(value);
  if (date === INCOMPLETE || time === INCOMPLETE) return { code: "incomplete" };
  if (!date) return { code: "dateMissing" };
  if (!time) return { code: "timeMissing" };
  return checkDay(date);
}

function checkMoments(values: Values): Errors {
  const errors: Errors = {};
  for (const [key, value] of Object.entries(values)) {
    const error = checkMoment(value);
    if (error) errors[key] = error;
  }
  return errors;
}

/**
 * Two moments where the second follows the first. The same moment is fine, unless `strict`. Empty and wrong ones are
 * skipped. The error goes to the field that was just changed, because that is where the person is looking.
 */
function checkOrder([first, second]: [string, string], strict: boolean, values: Values, saved: Values, errors: Errors) {
  if (!values[first] || !values[second] || errors[first] || errors[second]) return;
  const gap = milliseconds(values[second]) - milliseconds(values[first]);
  if (gap > 0 || (gap === 0 && !strict)) return;
  const onlyFirstChanged = values[first] !== saved[first] && values[second] === saved[second];
  if (onlyFirstChanged)
    errors[first] = { code: strict ? "mustBeBefore" : "notAfter", other: second, date: fromVietnamInput(values[second]) };
  else errors[second] = { code: strict ? "mustBeAfter" : "notBefore", other: first, date: fromVietnamInput(values[first]) };
}

export const sections: Record<SectionName, Section> = {
  registration: {
    read: (s) => ({ starts: s.starts, ends: s.ends, opened: String(s.opened) }),
    check(values, semester) {
      const errors: Errors = {};
      for (const key of ["starts", "ends"]) {
        const error = !values[key] ? { code: "required" as const } : checkDay(values[key]);
        if (error) errors[key] = error;
      }
      if (errors.starts || errors.ends) return errors;
      // Days are written year first, so comparing the text compares the days.
      if (values.starts > values.ends) {
        if (values.ends === semester.ends) errors.starts = { code: "notAfter", other: "ends", date: values.ends };
        else errors.ends = { code: "notBefore", other: "starts", date: values.starts };
      } else if (semester.cvResultAt && new Date(semester.cvResultAt) < endOfVietnamDay(values.ends)) {
        errors.ends = { code: "endsAfterCvResult", date: semester.cvResultAt };
      }
      return errors;
    },
    toChange: ({ opened, ...days }) => ({ ...days, ...(opened !== undefined && { opened: opened === "true" }) }),
  },

  results: {
    read: (s) => ({
      cvResultAt: toVietnamInput(s.cvResultAt),
      slotDeadlineAt: toVietnamInput(s.slotDeadlineAt),
      interviewResultAt: toVietnamInput(s.interviewResultAt),
    }),
    check(values, semester) {
      const errors = checkMoments(values);
      if (values.cvResultAt && !errors.cvResultAt && milliseconds(values.cvResultAt) < endOfVietnamDay(semester.ends).getTime())
        errors.cvResultAt = { code: "cvBeforeRegistrationEnds", date: semester.ends };
      const saved = sections.results.read(semester);
      checkOrder(["cvResultAt", "slotDeadlineAt"], true, values, saved, errors);
      checkOrder(["cvResultAt", "interviewResultAt"], false, values, saved, errors);
      return errors;
    },
    toChange: (changed) => mapValues(changed, momentOrNull),
  },

};

/** Fields the server names in brackets, for example "The CV result date (cvResultAt) cannot be before ...". */
export function fieldsNamedIn(serverMessage: string): string[] {
  return Array.from(serverMessage.matchAll(/\((\w+)\)/g), (match) => match[1]);
}

/** The rules about the interview slots are known to the server only. What it says about them, as an error for the field. */
export function refusalCode(serverMessage: string): FieldErrorCode {
  if (serverMessage.includes("before the first interview slot")) return "deadlineAfterFirstSlot";
  if (serverMessage.includes("before the last interview slot")) return "resultBeforeLastSlot";
  return "refused";
}

/** The section that holds a field, to say where a problem has to be fixed. */
export function sectionOf(field: string, semester: Semester): SectionName | undefined {
  return (Object.keys(sections) as SectionName[]).find((name) => field in sections[name].read(semester));
}
