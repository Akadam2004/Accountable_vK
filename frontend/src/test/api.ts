import { vi } from "vitest";

/** A reply other than 200 with JSON, such as a 404, or a 422 with each field's message. */
export class Reply {
  constructor(
    readonly status: number,
    readonly body?: unknown,
  ) {}
}

type Route = object | undefined | ((body: unknown) => unknown);

/** A reply that is a file, such as an export, with the name its `Content-Disposition` gives. */
export function fileReply(content: string, filename: string, type = "text/csv"): Response {
  return new Response(content, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

export type Request = { method: string; path: string; body: unknown };

/**
 * Stands in for the JSON API. Each route is "METHOD /path" as the app asks for it, under
 * /api, with its reply: data, a `Reply`, or a function of the request's body, which can
 * return a promise to hold the reply back. A route with no reply answers 204. Anything
 * else is a 404. Returns the requests, in the order sent.
 */
export function stubApi(routes: Record<string, Route>): Request[] {
  const requests: Request[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const path = url.replace(/^\/api/, "");
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ method, path, body });
    const key = `${method} ${path}`;
    if (!(key in routes)) return Response.json({ detail: "Not found." }, { status: 404 });
    const route = routes[key];
    const reply = await (typeof route === "function" ? route(body) : route);
    if (reply instanceof Response) return reply;
    if (reply instanceof Reply) {
      return reply.body === undefined
        ? new Response(null, { status: reply.status })
        : Response.json(reply.body, { status: reply.status });
    }
    return reply === undefined ? new Response(null, { status: 204 }) : Response.json(reply);
  });
  return requests;
}

/** The changes sent, leaving out the reads. */
export const changes = (requests: Request[]) => requests.filter((r) => r.method !== "GET");
