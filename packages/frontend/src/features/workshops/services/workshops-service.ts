import { apiDelete, apiGet, apiPatch, apiPost } from "@/shared/lib/api";
import { savedWorkshopSchema, workshopListSchema, type Workshop, type WorkshopInput } from "../models/workshop";

const path = (id: string) => `/staff/workshops/${encodeURIComponent(id)}`;

/** This semester's workshops by date. Drafts are included for Admin and the Tech Manager only. */
export async function fetchWorkshops(signal?: AbortSignal): Promise<Workshop[]> {
  return (await apiGet("/staff/workshops", workshopListSchema, signal)).items;
}

/** Creates a draft, or changes the workshop with this id. `notify` emails the change to those who were told about it. */
export async function saveWorkshop(input: WorkshopInput, id?: string, notify = false): Promise<void> {
  await (id ? apiPatch(path(id), { ...input, notify }, savedWorkshopSchema) : apiPost("/staff/workshops", input, savedWorkshopSchema));
}

/** Emails everyone on the roster who has not had this workshop's email yet; `notify` also emails the others. */
export async function publishWorkshop(id: string, notify: boolean): Promise<void> {
  await apiPatch(path(id), { status: "published", notify }, savedWorkshopSchema);
}

/** Members no longer see it. Nobody is emailed. */
export async function takeBackWorkshop(id: string): Promise<void> {
  await apiPatch(path(id), { status: "draft" }, savedWorkshopSchema);
}

/** For good, and everyone who was told about it gets an email. */
export async function cancelWorkshop(id: string): Promise<void> {
  await apiPost(`${path(id)}/cancel`, {}, savedWorkshopSchema);
}

/** Drafts only: the server refuses a published workshop. */
export async function deleteWorkshop(id: string): Promise<void> {
  await apiDelete(path(id));
}

export async function resendWorkshopEmails(id: string): Promise<void> {
  await apiPost(`${path(id)}/emails`, {}, savedWorkshopSchema);
}
