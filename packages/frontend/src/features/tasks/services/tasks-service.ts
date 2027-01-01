import { z } from "zod";
import { apiDelete, apiGet, apiHref, apiPatch, apiPost, apiPostForm } from "@/shared/lib/api";
import { boardSchema, savedSchema, type Board, type NewItem, type Step, type TaskInput, type TaskItem } from "../models/task";

const board = (projectId: string) => `/staff/projects/${encodeURIComponent(projectId)}/tasks`;
const path = (projectId: string, taskId: string) => `${board(projectId)}/${encodeURIComponent(taskId)}`;

export async function fetchBoard(projectId: string, signal?: AbortSignal): Promise<Board> {
  return apiGet(board(projectId), boardSchema, signal);
}

/** Creates a task, or changes the one with this id. Returns its id. */
export async function saveTask(projectId: string, input: TaskInput, taskId?: string): Promise<string> {
  const saved = taskId ? await apiPatch(path(projectId, taskId), input, savedSchema) : await apiPost(board(projectId), input, savedSchema);
  return saved.id;
}

export async function deleteTask(projectId: string, taskId: string): Promise<void> {
  await apiDelete(path(projectId, taskId));
}

export async function takeStep(projectId: string, taskId: string, step: Step, comment?: string): Promise<void> {
  await apiPost(`${path(projectId, taskId)}/steps`, { step, comment }, z.object({ id: z.string() }));
}

export async function addItem(projectId: string, taskId: string, kind: TaskItem["kind"], item: NewItem): Promise<void> {
  const to = `${path(projectId, taskId)}/items`;
  if (typeof item === "string") {
    await apiPost(to, { kind, url: item }, savedSchema);
    return;
  }
  const form = new FormData();
  form.set("kind", kind);
  form.set("file", item);
  await apiPostForm(to, form, savedSchema);
}

export async function removeItem(projectId: string, taskId: string, itemId: string): Promise<void> {
  await apiDelete(`${path(projectId, taskId)}/items/${encodeURIComponent(itemId)}`);
}

export const fileHref = (projectId: string, taskId: string, itemId: string) =>
  apiHref(`${path(projectId, taskId)}/items/${encodeURIComponent(itemId)}/file`);
