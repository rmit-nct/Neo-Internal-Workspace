import { apiGet } from "@/shared/lib/api";
import { applicantListSchema, toApplicantSummary } from "../models/applicant-list";
import { applicantDetailSchema, toApplicant } from "../models/applicant-detail";
import type { Applicant, ApplicantSummary } from "../models/applicant";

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
