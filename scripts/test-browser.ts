import { spawnSync } from "node:child_process";

const fixtureUrl = "http://127.0.0.1:4193";
const fixtureKey = "sb_publishable_shilpsetu_test_fixture";
const env = {
  ...process.env,
  SUPABASE_URL: fixtureUrl,
  SUPABASE_PUBLISHABLE_KEY: fixtureKey,
  SUPABASE_SERVICE_ROLE_KEY: "",
  VITE_SUPABASE_URL: fixtureUrl,
  VITE_SUPABASE_PUBLISHABLE_KEY: fixtureKey,
  VITE_PUBLIC_SITE_URL: "",
  VITE_ENABLE_GUEST_LOGIN: "true",
  GEMINI_API_KEY: "",
  SHILPSETU_VERIFY_BUILD: "true",
};

for (const args of [
  ["run", "build"],
  ["x", "playwright", "test"],
]) {
  const child = spawnSync("bun", args, { env, stdio: "inherit" });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
