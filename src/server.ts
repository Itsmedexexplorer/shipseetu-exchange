import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { errorPageResponse, isDocumentRequest } from "./lib/error-page.server";
import { httpErrorStatus } from "./lib/http-errors";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

// A process-wide cap protects public and unauthenticated routes before database work.
// Signed-in uploads, model calls and market writes also have account-level limits.
const requestWindows = {
  documents: { limit: 900, minute: -1, calls: 0 },
  publicPhotos: { limit: 900, minute: -1, calls: 0 },
  api: { limit: 300, minute: -1, calls: 0 },
  serverFunctions: { limit: 300, minute: -1, calls: 0 },
};

function requestBackoff(path: string, documentRequest: boolean) {
  if (path === "/api/health") return 0;
  const window = path.startsWith("/api/listing-photo/")
    ? requestWindows.publicPhotos
    : path.startsWith("/api/")
      ? requestWindows.api
      : path.startsWith("/_serverFn")
        ? requestWindows.serverFunctions
        : documentRequest
          ? requestWindows.documents
          : null;
  if (!window) return 0;
  const now = Date.now();
  const minute = Math.floor(now / 60_000);
  if (window.minute !== minute) {
    window.minute = minute;
    window.calls = 0;
  }
  if (window.calls >= window.limit) return Math.ceil(((minute + 1) * 60_000 - now) / 1000);
  window.calls += 1;
  return 0;
}

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const documentRequest = isDocumentRequest(request);
    const retryAfter = requestBackoff(new URL(request.url).pathname, documentRequest);
    if (retryAfter) {
      const headers = new Headers({
        "Retry-After": String(retryAfter),
        "Cache-Control": "no-store",
      });
      if (documentRequest) return errorPageResponse(request, 429, headers);
      return Response.json(
        { error: "Too many requests. Try again shortly." },
        { status: 429, headers },
      );
    }
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const contentType = response.headers.get("content-type") ?? "";
      if (documentRequest && response.status >= 400 && !contentType.includes("text/html")) {
        if (response.status >= 500) {
          const captured = consumeLastCapturedError();
          if (captured) console.error(captured);
        }
        void response.body?.cancel().catch(() => undefined);
        return errorPageResponse(request, response.status, response.headers);
      }
      return response;
    } catch (error) {
      const status = httpErrorStatus(error);
      if (status >= 500) console.error(error);
      if (documentRequest) return errorPageResponse(request, status);
      return Response.json({ error: "Could not complete the request." }, { status });
    }
  },
};
