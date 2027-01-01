import { z } from "zod";
import { apiDelete, apiGet, apiPatch, apiPost, apiPostCsv } from "@/shared/lib/api";
import {
  activeResultSchema,
  importPreviewSchema,
  importResultSchema,
  memberListSchema,
  memberSchema,
  type Department,
  type Member,
  type PreviewRow,
} from "../models/member";

// The server decides which department's members this account sees and may import.
export async function fetchMembers(signal?: AbortSignal): Promise<Member[]> {
  return (await apiGet("/staff/members", memberListSchema, signal)).items;
}

/** Checks a CSV file on the server. Saves nothing. */
export async function previewImport(csv: string): Promise<PreviewRow[]> {
  return (await apiPostCsv("/staff/members/import/preview", csv, importPreviewSchema)).rows;
}

/** Saves the file and returns how many people were added. The server checks every row again first. */
export async function confirmImport(csv: string): Promise<number> {
  return (await apiPostCsv("/staff/members/import", csv, importResultSchema)).added;
}

/** The signed-in account's own entry. Fails with "notFound" when it is not on this semester's roster. */
export async function fetchProfile(signal?: AbortSignal): Promise<Member> {
  return apiGet("/staff/members/me", memberSchema, signal);
}

export async function addMember(member: { fullName: string; email: string; dept: Department }): Promise<void> {
  await apiPost("/staff/members", member, importResultSchema);
}

/** Switches sign-in on or off for this person. */
export async function setMemberActive(id: string, active: boolean): Promise<void> {
  await apiPatch(`/staff/members/${encodeURIComponent(id)}`, { active }, activeResultSchema);
}

/** Takes the person off this semester's roster. The account stays. */
export async function removeMember(id: string): Promise<void> {
  await apiDelete(`/staff/members/${encodeURIComponent(id)}`, z.undefined());
}
