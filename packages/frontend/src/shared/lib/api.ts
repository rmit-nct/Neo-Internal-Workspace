import type { z } from "zod";

// The one place the app talks to the API. In staging and in local runs Express serves the pages and
// the API on one origin, so a relative URL works and the browser's staff sign-in covers every call.
const BASE = "/api/phase1";

/** Why a call failed, without the server's own wording (screens write their own, translated text). */
export type ApiFailure = "signin" | "forbidden" | "notFound" | "rateLimited" | "failed";

export class ApiError extends Error {
  readonly failure: ApiFailure;
  readonly status: number;

  constructor(status: number) {
    super(`API request failed (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.failure =
      status === 401 ? "signin" : status === 403 ? "forbidden" : status === 404 ? "notFound" : status === 429 ? "rateLimited" : "failed";
  }
}

/** GET a JSON resource and check its shape. A response that does not match the schema counts as a failed call. */
export async function apiGet<S extends z.ZodType>(path: string, schema: S, signal?: AbortSignal): Promise<z.output<S>> {
  const response = await fetch(BASE + path, { cache: "no-store", signal });
  if (!response.ok) throw new ApiError(response.status);
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) throw new ApiError(502);
  return parsed.data;
}

/** POST a JSON body and check the JSON answer, with the same failure handling as `apiGet`. */
export async function apiPost<S extends z.ZodType>(path: string, body: unknown, schema: S, signal?: AbortSignal): Promise<z.output<S>> {
  const response = await fetch(BASE + path, {
    method: "POST",
    cache: "no-store",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new ApiError(response.status);
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) throw new ApiError(502);
  return parsed.data;
}

/** POST a CSV file's text and check the JSON answer, with the same failure handling as `apiGet`. */
export async function apiPostCsv<S extends z.ZodType>(path: string, csv: string, schema: S, signal?: AbortSignal): Promise<z.output<S>> {
  const response = await fetch(BASE + path, {
    method: "POST",
    cache: "no-store",
    signal,
    headers: { "Content-Type": "text/csv; charset=utf-8" },
    body: csv,
  });
  if (!response.ok) throw new ApiError(response.status);
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) throw new ApiError(502);
  return parsed.data;
}

/** POST a form that may hold a file and check the JSON answer, with the same failure handling as `apiGet`. */
export async function apiPostForm<S extends z.ZodType>(path: string, form: FormData, schema: S): Promise<z.output<S>> {
  // No Content-Type here: the browser adds it together with the boundary between the parts.
  const response = await fetch(BASE + path, { method: "POST", cache: "no-store", body: form });
  if (!response.ok) throw new ApiError(response.status);
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) throw new ApiError(502);
  return parsed.data;
}

/** PATCH a JSON body and check the JSON answer, with the same failure handling as `apiGet`. */
export async function apiPatch<S extends z.ZodType>(path: string, body: unknown, schema: S): Promise<z.output<S>> {
  const response = await fetch(BASE + path, {
    method: "PATCH",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new ApiError(response.status);
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) throw new ApiError(502);
  return parsed.data;
}

/** DELETE a resource. The API answers 204 with no body. */
export async function apiDelete(path: string): Promise<void> {
  const response = await fetch(BASE + path, { method: "DELETE", cache: "no-store" });
  if (!response.ok) throw new ApiError(response.status);
}

/** The address of a file, for a download link. The sign-in cookie goes with it. */
export const apiHref = (path: string): string => BASE + path;
