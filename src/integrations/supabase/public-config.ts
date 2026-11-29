const configElementId = "shilpsetu-public-config";

function publishableKey(value: string): string {
  if (value.startsWith("sb_publishable_")) return value;
  const segments = value.split(".");
  if (segments.length !== 3 || !segments[1]) return "";
  try {
    const payload = JSON.parse(atob(segments[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.role === "anon" ? value : "";
  } catch {
    return "";
  }
}

export function readPublicConfig() {
  if (typeof document !== "undefined") {
    const config = document.getElementById(configElementId)?.textContent;
    if (config) {
      const value = JSON.parse(config) as ReturnType<typeof readConfigFromEnvironment>;
      return { ...value, supabaseKey: publishableKey(value.supabaseKey) };
    }
  }
  return readConfigFromEnvironment();
}

function readConfigFromEnvironment() {
  const env = typeof process === "undefined" ? undefined : process.env;
  return {
    supabaseUrl:
      env?.["SUPABASE_URL"] ||
      env?.["VITE_SUPABASE_URL"] ||
      import.meta.env["VITE_SUPABASE_URL"] ||
      "",
    supabaseKey: publishableKey(
      env?.["SUPABASE_PUBLISHABLE_KEY"] ||
        env?.["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
        import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
        "",
    ),
    siteUrl: env?.["VITE_PUBLIC_SITE_URL"] || import.meta.env["VITE_PUBLIC_SITE_URL"] || "",
  };
}

export function publicConfigScript() {
  return {
    id: configElementId,
    type: "application/json",
    dangerouslySetInnerHTML: {
      __html: JSON.stringify(readPublicConfig()).replaceAll("<", "\\u003c"),
    },
  };
}
