import { apiGet, apiPostCsv } from "@/shared/lib/api";
import { importPreviewSchema, importResultSchema, memberListSchema, type Member, type PreviewRow } from "../models/member";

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
