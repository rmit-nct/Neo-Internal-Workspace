import type { Retention } from "./retention";
import type { RoundStatus } from "./rounds";

export type ResultDate = "cvResultAt" | "interviewResultAt";

/**
 * The result dates that can no longer change, because emails of that round already started going out. The server
 * has no field for this, so it is worked out from two answers the page already has:
 *  - a round is "sent" when every email of it is confirmed;
 *  - an unconfirmed email means a round started but did not finish. The interview round starts only after the CV
 *    round is sent, so the unconfirmed email belongs to the CV round until then, and to the interview round after.
 * One case stays hidden (some emails confirmed, others not started yet). Then the field can still be edited, the
 * server refuses the save, and the page locks the date at that moment (use-section-form.ts).
 */
export function lockedDates(rounds: RoundStatus[], reasons: Retention["reasons"]): ResultDate[] {
  const sent = (name: RoundStatus["round"]) => rounds.some((r) => r.round === name && r.state === "sent");
  const unfinished = reasons.includes("emailsUnconfirmed");
  const locked: ResultDate[] = [];
  if (sent("cv") || unfinished) locked.push("cvResultAt");
  if (sent("interview") || (unfinished && sent("cv"))) locked.push("interviewResultAt");
  return locked;
}
