import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ command, mode }) => {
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
      "OPENAI_API_KEY",
      "OPENAI_IMAGE_MODEL",
      "BHASHINI_INFERENCE_KEY",
      "BHASHINI_ASR_EN",
      "BHASHINI_ASR_HI",
      "BHASHINI_ASR_MR",
      "BHASHINI_ASR_TA",
      "BHASHINI_ASR_TE",
      "BHASHINI_ASR_KN",
    ]) {
      if (env[name] !== undefined) process.env[name] ??= env[name];
    }
  }

  return {
    resolve: { tsconfigPaths: true },
    server: { watch: { ignored: ["**/.output/**", "**/.nitro/**"] } },
    plugins: [
      tanstackStart({ server: { entry: "server" } }),
      ...(command === "build" ? nitro({ preset: "node-server" }) : []),
      react(),
      tailwindcss(),
    ],
  };
});
