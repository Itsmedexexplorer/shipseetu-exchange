import { createServerClient } from "@supabase/ssr";
import { getCookies, getRequest, setCookie, setResponseHeaders } from "@tanstack/react-start/server";
import type { Database } from "./types";
import { readPublicConfig } from "./public-config";

export function getSupabaseServerClient() {
  const { supabaseUrl: url, supabaseKey: key } = readPublicConfig();
  if (!url || !key) throw new Error("Set the Supabase project URL and publishable key.");

  const request = getRequest();
  return createServerClient<Database>(url, key, {
    cookieOptions: {
      sameSite: "lax",
      secure: new URL(request.url).protocol === "https:",
    },
    cookies: {
      getAll: () => Object.entries(getCookies()).map(([name, value]) => ({ name, value })),
      setAll: (cookies, headers) => {
        for (const { name, value, options } of cookies) setCookie(name, value, options);
        setResponseHeaders(new Headers(headers));
      },
    },
  });
}
