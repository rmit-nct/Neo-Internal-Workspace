import { z } from "zod";
import { apiGet, apiPost, apiPut } from "@/shared/lib/api";
import { applicantListSchema, toApplicantSummary } from "../models/applicant-list";
import { applicantDetailSchema, toApplicant } from "../models/applicant-detail";
import type { Applicant, ApplicantSummary, Department } from "../models/applicant";
import { reviewSchema, roundsSchema, type Review, type Round, type RoundsStatus } from "../models/review";

export type ApplicantListResult = {
  applicants: ApplicantSummary[];
  /** How many applicants the signed-in account may see in all. Larger than `applicants.length` when the server caps the list. */
  total: number;
};

// FR-28 and FR-29: the server decides who sees which applicants; the page shows what it gets.
export async function fetchApplicantList(signal?: AbortSignal): Promise<ApplicantListResult> {
  const dto = await apiGet("/staff/applications", applicantListSchema, signal);
  return { applicants: dto.items.map(toApplicantSummary), total: dto.total };
}

// One full application, for the detail panel. The server applies the same role check as for the list and
// answers 404 for an application the account may not see, exactly as for an unknown id.
export async function fetchApplicant(id: string, signal?: AbortSignal): Promise<Applicant> {
  const dto = await apiGet(`/staff/applications/${encodeURIComponent(id)}`, applicantDetailSchema, signal);
  return toApplicant(dto);
}

// A link to the CV that works for about a minute and needs no sign-in (the server signs it). Ask for a new one
// each time it is needed (preview when the panel opens, a fresh one when Open or Download is pressed). The path
// must stay inside the CV route, so a wrong answer can never point the browser somewhere else.
const cvLinkSchema = z.object({
  url: z.string().regex(/^\/api\/phase1\/cv\/[0-9a-f-]{36}\?/i),
  expiresAt: z.string(),
});

export async function fetchCvLink(id: string, disposition: "inline" | "attachment", signal?: AbortSignal): Promise<string> {
  const link = await apiPost(`/staff/applications/${encodeURIComponent(id)}/cv-link`, { disposition }, cvLinkSchema, signal);
  return link.url;
}

/** What to save for one department in one round: a status, a note, or both. `status: null` sets it back to pending. */
export type DecisionChange = { status?: "approved" | "rejected" | null; note?: string | null };

// The tracker's "save approve/reject per department". The server checks the role again: a manager may
// write only their own department, Admin any department of the round.
export function saveDecision(id: string, round: Round, department: Department, change: DecisionChange): Promise<Review> {
  return apiPut(`/staff/applications/${id}/decisions/${round}/${department}`, change, reviewSchema);
}

export function fetchRounds(signal?: AbortSignal): Promise<RoundsStatus> {
  return apiGet("/staff/rounds", roundsSchema, signal);
}
