import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ command, mode }) => {
  const verifyBuild = process.env["SHILPSETU_VERIFY_BUILD"] === "true";
  if (command === "serve") {
    const env = loadEnv(mode, process.cwd(), "");
    for (const name of [
      "SUPABASE_URL",
      "SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "VITE_SUPABASE_URL",
      "VITE_SUPABASE_PUBLISHABLE_KEY",
      "GEMINI_API_KEY",
      "GEMINI_TEXT_MODEL",
      "GEMINI_IMAGE_MODEL",
    ]) {
      if (env[name] !== undefined) process.env[name] ??= env[name];
    }
  }

  return {
    resolve: { tsconfigPaths: true },
    server: { watch: { ignored: ["**/.output/**", "**/.output-verify/**", "**/.nitro/**"] } },
    plugins: [
      tanstackStart({ server: { entry: "server" } }),
      ...(command === "build"
        ? nitro({
            preset: "node-server",
            ...(verifyBuild ? { output: { dir: ".output-verify" } } : {}),
          })
        : []),
      react(),
      tailwindcss(),
    ],
  };
});
