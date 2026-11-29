import { spawnSync } from "node:child_process";

const hookPath = ".githooks";
const existing = spawnSync("git", ["config", "--get", "core.hooksPath"], { encoding: "utf8" });
if (existing.error) throw existing.error;
const configured = existing.stdout.trim();
if (configured && configured !== hookPath) {
  throw new Error(
    `Git already uses ${configured}. Add the repository hooks there or remove that setting first.`,
  );
}

const result = spawnSync("git", ["config", "--local", "core.hooksPath", hookPath], {
  stdio: "inherit",
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
console.log("Git will verify this checkout after pulls and before pushes.");
