// The numbers and dates Admin sees first. Only counts: no names and no emails.

import { reject } from "../../shared/http-error.mjs";
import { dayOf, endOfDay, startOfDay } from "../../shared/vietnam-time.mjs";
import { findCurrentSemester, findToday } from "../semesters/semesters.repository.mjs";
import { registrationState } from "../semesters/semesters.rules.mjs";
import { countPerDay } from "./applicants.repository.mjs";
import { DEPARTMENTS } from "./recruitment.model.mjs";
import { loadStandings } from "./standings.service.mjs";

export async function getOverview({ sql, depts }) {
  const semester = (await findCurrentSemester(sql)) ?? reject("No current semester.", 404);
  const { starts, ends, opened } = semester;
  const standings = await loadStandings(sql, depts, semester.id);
  const withResult = (result) => standings.filter((p) => p.stand.result === result).length;
  return {
    semesterId: semester.id,
    registration: { state: registrationState(semester, await findToday(sql)), starts, ends, opened },
    applications: standings.length,
    perDay: await countPerDay(sql, semester.id),
    rounds: { cv: countRound("cv", standings), interview: countRound("interview", standings) },
    outcomes: {
      accepted: withResult("accepted"),
      rejected: withResult("rejected"),
      inProgress: withResult("inProgress"),
    },
    unconfirmedEmails: standings.flatMap((p) => p.deliveries).filter((d) => !d.sentAt).length,
    nextDates: nextDates(semester, new Date()),
  };
}

/** For each department: how many applicants of this round it still has to decide, approved and rejected. */
function countRound(round, standings) {
  const counts = Object.fromEntries(DEPARTMENTS.map((d) => [d, { pending: 0, approved: 0, rejected: 0 }]));
  for (const { stand } of standings) {
    const { departments, pending, approved } = stand[round];
    for (const department of departments) {
      const status = pending.includes(department) ? "pending" : approved.includes(department) ? "approved" : "rejected";
      counts[department][status]++;
    }
  }
  return counts;
}

/**
 * The dates that are set and still to come, soonest first. `date` is the day in Vietnam. `at` is the
 * exact moment, or null for a whole day. The last day of registration stays in the list until it is over.
 */
function nextDates(semester, now) {
  const { starts, ends, semesterStart, cvResultAt, slotDeadlineAt, interviewResultAt, milestones, firstMeeting } = semester;
  const days = [
    { key: "starts", date: starts, moment: startOfDay(starts) },
    { key: "ends", date: ends, moment: endOfDay(ends) },
    ...(semesterStart ? [{ key: "semesterStart", date: semesterStart, moment: startOfDay(semesterStart) }] : []),
  ];
  const moments = Object.entries({ cvResultAt, slotDeadlineAt, interviewResultAt, ...milestones, firstMeetingAt: firstMeeting.at })
    .filter(([, at]) => at)
    .map(([key, at]) => ({ key, date: dayOf(at), at: new Date(at).toISOString(), moment: new Date(at) }));
  return [...days, ...moments]
    .filter(({ moment }) => moment > now)
    .sort((a, b) => a.moment - b.moment)
    .map(({ key, date, at = null }) => ({ key, date, at }));
}
