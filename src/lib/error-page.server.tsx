import { renderToStaticMarkup } from "react-dom/server";
import { ErrorScreen } from "@/components/shilp/ErrorScreen";
import appCss from "../styles.css?url";
import { errorMessage } from "./http-errors";
import { appearanceScript, browserThemeColors } from "./appearance";

export function isDocumentRequest(request: Request) {
  const path = new URL(request.url).pathname;
  return (
    (request.method === "GET" || request.method === "HEAD") &&
    path !== "/api" &&
    !path.startsWith("/api/") &&
    !path.startsWith("/_serverFn") &&
    (request.headers.get("accept") ?? "").includes("text/html")
  );
}

export function errorPageResponse(request: Request, status: number, originalHeaders?: Headers) {
  const locale = /^hi(?:[-,;]|$)/i.test(request.headers.get("accept-language") ?? "") ? "hi" : "en";
  const headers = new Headers(originalHeaders);
  for (const key of ["content-length", "content-encoding", "etag", "last-modified"]) {
    headers.delete(key);
  }
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "no-store");
  headers.append("vary", "Accept-Language");
  const html =
    request.method === "HEAD"
      ? null
      : "<!doctype html>" +
        renderToStaticMarkup(
          <html lang={locale}>
            <head>
              <meta charSet="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1" />
              <meta name="theme-color" content={browserThemeColors.light} />
              <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
              <link rel="stylesheet" href={appCss} />
              <title>{errorMessage(status, locale).title} · ShilpSetu</title>
            </head>
            <body style={{ margin: 0 }}>
              <ErrorScreen status={status} locale={locale} />
            </body>
          </html>,
        );
  return new Response(html, { status, headers });
}
