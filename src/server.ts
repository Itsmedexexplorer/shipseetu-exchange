import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { errorPageResponse, isDocumentRequest } from "./lib/error-page.server";
import { httpErrorStatus } from "./lib/http-errors";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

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
