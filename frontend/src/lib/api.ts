// A small `fetch` wrapper for the JSON API under /api. Every call carries the signed-in
// session's token (spec 3.6), and a 401 ends the session (U3).

import { session } from "./session";

export type FieldError = { field: string; message: string };

/** An error from the API, with its plain-English `detail` and per-field `errors`. */
export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly errors: FieldError[];

  constructor(status: number, detail: string, errors: FieldError[] = []) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.errors = errors;
  }

  /** The message for one field, if the API gave one. */
  fieldMessage(field: string): string | undefined {
    return this.errors.find((e) => e.field === field)?.message;
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

function headers(body: unknown): Record<string, string> {
  const token = session.accessToken();
  return {
    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** Sends the request and returns the response, or throws the `ApiError` it deserves. */
async function request(path: string, method: Method, body?: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: headers(body),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Couldn't reach Accountable. Check it's still running, then try again.");
  }

  if (response.status === 401) session.endSession();
  if (!response.ok) {
    let detail = "Something went wrong. Try again.";
    let errors: FieldError[] = [];
    try {
      const data = await response.json();
      if (typeof data?.detail === "string") detail = data.detail;
      if (Array.isArray(data?.errors)) errors = data.errors;
    } catch {
      // Not JSON: keep the general message.
    }
    throw new ApiError(response.status, detail, errors);
  }
  return response;
}

export async function api<T>(path: string, method: Method = "GET", body?: unknown): Promise<T> {
  const response = await request(path, method, body);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** A file from the API, with the name its `Content-Disposition` gives it (spec E1, E2). */
export async function download(
  path: string,
  method: Method = "GET",
  body?: unknown,
): Promise<{ blob: Blob; filename: string }> {
  const response = await request(path, method, body);
  const disposition = response.headers.get("Content-Disposition") ?? "";
  return {
    blob: await response.blob(),
    filename: /filename="([^"]+)"/.exec(disposition)?.[1] ?? "accountable-export",
  };
}

export const get = <T>(path: string) => api<T>(path);
export const post = <T>(path: string, body?: unknown) => api<T>(path, "POST", body ?? {});
export const patch = <T>(path: string, body: unknown) => api<T>(path, "PATCH", body);
export const remove = (path: string) => api<void>(path, "DELETE");
