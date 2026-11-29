import { createServerClient } from "@supabase/ssr";
import { getCookies, getRequest, setCookie, setResponseHeaders } from "@tanstack/react-start/server";
import type { Database } from "./types";

export function getSupabaseServerClient() {
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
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
