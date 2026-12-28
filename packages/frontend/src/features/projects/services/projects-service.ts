import { apiGet, apiPatch, apiPost } from "@/shared/lib/api";
import {
  githubActivitySchema,
  projectListSchema,
  projectSchema,
  savedProjectSchema,
  type GithubActivity,
  type Project,
  type ProjectInput,
  type ProjectSummary,
} from "../models/project";

const path = (id: string) => `/staff/projects/${encodeURIComponent(id)}`;

/** This semester's projects. The Tech Manager gets all of them, everyone else the ones they are in. */
export async function fetchProjects(signal?: AbortSignal): Promise<ProjectSummary[]> {
  return (await apiGet("/staff/projects", projectListSchema, signal)).items;
}

export async function fetchProject(id: string, signal?: AbortSignal): Promise<Project> {
  return apiGet(path(id), projectSchema, signal);
}

export async function fetchGithubActivity(id: string, signal?: AbortSignal): Promise<GithubActivity> {
  return apiGet(`${path(id)}/github`, githubActivitySchema, signal);
}

/** Creates a project, or changes the one with this id. Returns its id. */
export async function saveProject(input: ProjectInput, id?: string): Promise<string> {
  const saved = id ? await apiPatch(path(id), input, savedProjectSchema) : await apiPost("/staff/projects", input, savedProjectSchema);
  return saved.id;
}
