import type { z } from "zod";

// The one place the app talks to the API. In staging and in local runs Express serves the pages and
// the API on one origin, so a relative URL works and the browser's staff sign-in covers every call.
const BASE = "/api/phase1";

/** Why a call failed, without the server's own wording (screens write their own, translated text). */
export type ApiFailure = "signin" | "forbidden" | "notFound" | "rateLimited" | "failed";

export class ApiError extends Error {
  readonly failure: ApiFailure;
  readonly status: number;
  /** The server's English sentence. Never show it: use it only to find out which field it names. */
  readonly serverMessage: string;

  constructor(status: number, serverMessage = "") {
    super(`API request failed (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.serverMessage = serverMessage;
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

/** PUT a JSON body and check the JSON answer, with the same failure handling as `apiGet`. */
export async function apiPut<S extends z.ZodType>(path: string, body: unknown, schema: S, signal?: AbortSignal): Promise<z.output<S>> {
  const response = await fetch(BASE + path, {
    method: "PUT",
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

/** PATCH only the fields that changed. A refusal keeps the server's sentence, so a form can find the field it names. */
export async function apiPatch<S extends z.ZodType>(path: string, body: unknown, schema: S): Promise<z.output<S>> {
  const response = await fetch(BASE + path, {
    method: "PATCH",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const answer = await response.json().catch(() => null);
    throw new ApiError(response.status, typeof answer?.error === "string" ? answer.error : "");
  }
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) throw new ApiError(502);
  return parsed.data;
}
