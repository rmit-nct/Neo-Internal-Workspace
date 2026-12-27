import { endOfVietnamDay, fromVietnamInput, toVietnamInput } from "@/shared/lib/vietnam-time";
import { departments } from "./department";
import type { Semester, SemesterChange } from "./semester";

// The five sections of the settings page, as pure functions: what the fields show, what is wrong with them,
// and what a save sends. The checks repeat the server's rules (packages/api/src/modules/semesters) so a mistake
// shows before saving. The server checks everything again.
//
// Every field holds text while it is edited: a day is "2027-01-05", a moment is "2027-01-05T09:00" in Vietnam
// time, the registration switch is "true" or "false", and an empty field is "".

export type Values = Record<string, string>;
export type SectionName = "registration" | "results" | "links" | "milestones" | "meeting";

export type FieldErrorCode =
  | "required" | "incomplete" | "dateMissing" | "timeMissing" | "year" | "notBefore" | "notAfter"
  | "endsAfterCvResult" | "cvBeforeRegistrationEnds" | "link" | "tooLong" | "refused";
/** `other` is the field this one does not fit with, `date` is that field's day or moment, `max` a length. */
export type FieldError = { code: FieldErrorCode; other?: string; date?: string; max?: number };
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
 * Moments that must follow each other. Empty and wrong ones are skipped. The error goes to the field that was
 * just changed, because that is where the person is looking.
 */
function checkOrder(keys: string[], values: Values, saved: Values, errors: Errors) {
  const inOrder = keys.filter((key) => values[key] && !errors[key]);
  for (let i = 1; i < inOrder.length; i++) {
    const [first, second] = [inOrder[i - 1], inOrder[i]];
    if (milliseconds(values[first]) <= milliseconds(values[second])) continue;
    const onlyFirstChanged = values[first] !== saved[first] && values[second] === saved[second];
    if (onlyFirstChanged) errors[first] = { code: "notAfter", other: second, date: fromVietnamInput(values[second]) };
    else errors[second] = { code: "notBefore", other: first, date: fromVietnamInput(values[first]) };
  }
}

function isBookingLink(value: string): boolean {
  return URL.canParse(value) && new URL(value).protocol === "https:" && value.length <= 500;
}

export const sections: Record<SectionName, Section> = {
  registration: {
    read: (s) => ({ starts: s.starts, ends: s.ends, opened: String(s.opened), semesterStart: s.semesterStart ?? "" }),
    check(values, semester) {
      const errors: Errors = {};
      for (const key of ["starts", "ends", "semesterStart"]) {
        const error = !values[key] && key !== "semesterStart" ? { code: "required" as const } : checkDay(values[key]);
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
    toChange: ({ opened, semesterStart, ...days }) => ({
      ...days,
      ...(opened !== undefined && { opened: opened === "true" }),
      ...(semesterStart !== undefined && { semesterStart: semesterStart || null }),
    }),
  },

  results: {
    read: (s) => ({ cvResultAt: toVietnamInput(s.cvResultAt), interviewResultAt: toVietnamInput(s.interviewResultAt) }),
    check(values, semester) {
      const errors = checkMoments(values);
      if (values.cvResultAt && !errors.cvResultAt && milliseconds(values.cvResultAt) < endOfVietnamDay(semester.ends).getTime())
        errors.cvResultAt = { code: "cvBeforeRegistrationEnds", date: semester.ends };
      checkOrder(["cvResultAt", "interviewResultAt"], values, sections.results.read(semester), errors);
      return errors;
    },
    toChange: (changed) => mapValues(changed, momentOrNull),
  },

  links: {
    read: (s) => Object.fromEntries(departments.map((d) => [d, s.bookingLinks[d] ?? ""])),
    check: (values) =>
      Object.fromEntries(
        Object.entries(values)
          .filter(([, value]) => value.trim() && !isBookingLink(value.trim()))
          .map(([key]) => [key, { code: "link" }]),
      ),
    toChange: (changed) => ({ bookingLinks: mapValues(changed, (value) => value.trim() || null) }),
  },

  milestones: {
    read: (s) => ({
      kickstartAt: toVietnamInput(s.milestones.kickstartAt),
      midtermShowcaseAt: toVietnamInput(s.milestones.midtermShowcaseAt),
      demoDayAt: toVietnamInput(s.milestones.demoDayAt),
    }),
    check(values, semester) {
      const errors = checkMoments(values);
      checkOrder(["kickstartAt", "midtermShowcaseAt", "demoDayAt"], values, sections.milestones.read(semester), errors);
      return errors;
    },
    toChange: (changed) => ({ milestones: mapValues(changed, momentOrNull) }),
  },

  meeting: {
    read: ({ firstMeeting }) => ({
      at: toVietnamInput(firstMeeting.at),
      room: firstMeeting.room ?? "",
      agenda: firstMeeting.agenda ?? "",
    }),
    check(values) {
      const errors = checkMoments({ at: values.at });
      if (values.room.length > 200) errors.room = { code: "tooLong", max: 200 };
      if (values.agenda.length > 2000) errors.agenda = { code: "tooLong", max: 2000 };
      return errors;
    },
    toChange: ({ at, ...texts }) => ({
      firstMeeting: { ...mapValues(texts, (value) => value.trim() || null), ...(at !== undefined && { at: momentOrNull(at) }) },
    }),
  },
};

/** Fields the server names in brackets, for example "The CV result date (cvResultAt) cannot be before ...". */
export function fieldsNamedIn(serverMessage: string): string[] {
  return Array.from(serverMessage.matchAll(/\((\w+)\)/g), (match) => match[1]);
}

/** The section that holds a field, to say where a problem has to be fixed. */
export function sectionOf(field: string, semester: Semester): SectionName | undefined {
  return (Object.keys(sections) as SectionName[]).find((name) => field in sections[name].read(semester));
}
