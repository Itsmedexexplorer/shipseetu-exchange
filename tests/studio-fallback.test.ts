import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const studioSource = readFileSync(
  new URL("../src/routes/_authenticated/studio.tsx", import.meta.url),
  "utf8",
);

describe("photo studio fallback", () => {
  test("tries authenticated AI cleanup before browser cleanup", () => {
    const aiRequest = studioSource.indexOf('"/api/enhance-photo"');
    const fallback = studioSource.indexOf(
      "const preview = await browserCleanup(photo);",
      aiRequest,
    );

    expect(aiRequest).toBeGreaterThan(-1);
    expect(fallback).toBeGreaterThan(aiRequest);
  });

  test("stores the fallback under the same reserved photo id", () => {
    expect(studioSource).toContain("photoId ?? draft.pendingPhotoId ?? crypto.randomUUID()");
    expect(studioSource).toContain("{ image: photo, studioImage: preview }");
    expect(studioSource).toContain("setFallbackUsed(true)");
  });
});
