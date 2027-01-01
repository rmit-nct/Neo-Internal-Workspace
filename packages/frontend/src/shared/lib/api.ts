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

/** Every call goes through here. A response that does not match the schema counts as a failed call. */
async function send<S extends z.ZodType>(
  method: string, path: string, schema: S, body?: unknown, signal?: AbortSignal, headers?: Record<string, string>,
): Promise<z.output<S>> {
  const response = await fetch(BASE + path, {
    method,
    cache: "no-store",
    signal,
    headers: { ...headers, ...(body !== undefined && { "Content-Type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    // A refusal keeps the server's sentence, so a form can find the field it names.
    const answer = await response.json().catch(() => null);
    throw new ApiError(response.status, typeof answer?.error === "string" ? answer.error : "");
  }
  const parsed = schema.safeParse(response.status === 204 ? undefined : await response.json()); // 204 has no body
  if (!parsed.success) throw new ApiError(502);
  return parsed.data;
}

export const apiGet = <S extends z.ZodType>(path: string, schema: S, signal?: AbortSignal, headers?: Record<string, string>) =>
  send("GET", path, schema, undefined, signal, headers);
export const apiPost = <S extends z.ZodType>(path: string, body: unknown, schema: S, signal?: AbortSignal) => send("POST", path, schema, body, signal);
export const apiPut = <S extends z.ZodType>(path: string, body: unknown, schema: S, signal?: AbortSignal, headers?: Record<string, string>) =>
  send("PUT", path, schema, body, signal, headers);
/** Sends only the fields that changed. */
export const apiPatch = <S extends z.ZodType>(path: string, body: unknown, schema: S) => send("PATCH", path, schema, body);
export const apiDelete = <S extends z.ZodType>(path: string, schema: S) => send("DELETE", path, schema);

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
