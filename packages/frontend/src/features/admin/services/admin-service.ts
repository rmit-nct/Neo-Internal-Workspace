import { apiGet, apiPatch, apiPost } from "@/shared/lib/api";
import { overviewSchema } from "../models/overview";
import { deletedSchema, retentionSchema } from "../models/retention";
import { roundsSchema } from "../models/rounds";
import { semesterSchema, type SemesterChange } from "../models/semester";

// Every call of the Admin pages. The server checks the role again on each one.
export const fetchSemester = (signal?: AbortSignal) => apiGet("/staff/semester", semesterSchema, signal);
export const fetchOverview = (signal?: AbortSignal) => apiGet("/staff/overview", overviewSchema, signal);
export const fetchRounds = (signal?: AbortSignal) => apiGet("/staff/rounds", roundsSchema, signal);
export const fetchRetention = (signal?: AbortSignal) => apiGet("/staff/retention", retentionSchema, signal);

/** Saves the fields that are sent, and answers with the whole semester. All or nothing. */
export const saveSemester = (change: SemesterChange) => apiPatch("/staff/semester", change, semesterSchema);

/** Deletes every rejected applicant, but only if there are still exactly `expected` of them. Cannot be undone. */
export const deleteRejected = (expected: number) =>
  apiPost("/staff/retention/delete-rejected", { expected }, deletedSchema);
