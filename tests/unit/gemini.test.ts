import { afterEach, beforeEach, expect, test } from "bun:test";
import { editProductImage, generateText, getGeminiKey } from "../../src/lib/gemini.server";

const fetchActual = globalThis.fetch;
const originalKey = process.env["GEMINI_API_KEY"];

beforeEach(() => {
  process.env["GEMINI_API_KEY"] = "test-provider-key";
});

afterEach(() => {
  globalThis.fetch = fetchActual;
  if (originalKey === undefined) delete process.env["GEMINI_API_KEY"];
  else process.env["GEMINI_API_KEY"] = originalKey;
});

test("returns structured mixed-language transcription", async () => {
  const schema = { type: "object", properties: { text: { type: "string" } } };
  const prompt = "Keep the spoken languages.";
  const recording = { inlineData: { mimeType: "audio/webm", data: "YXVkaW8=" } };
  globalThis.fetch = Object.assign(
    async (_url: unknown, init?: RequestInit) => {
      expect(new Headers(init?.headers).get("x-goog-api-key")).toBe("test-provider-key");
      expect(JSON.parse(String(init?.body))).toMatchObject({
        contents: [{ role: "user", parts: [recording] }],
        generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema },
        systemInstruction: { parts: [{ text: prompt }] },
      });
      return Response.json({
        candidates: [
          {
            content: {
              parts: [{ thought: true, text: "internal" }, { text: '{"text":"मिट्टी का bowl"}' }],
            },
          },
        ],
      });
    },
    { preconnect: fetchActual.preconnect },
  );
  await expect(generateText([recording], schema, prompt)).resolves.toEqual({
    text: "मिट्टी का bowl",
  });
});

test("requests an edited image and returns its data", async () => {
  const image = { mimeType: "image/jpeg", data: "cGhvdG8=" };
  globalThis.fetch = Object.assign(
    async (_url: unknown, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body))).toMatchObject({
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { imageSize: "1K" } },
      });
      return Response.json({ candidates: [{ content: { parts: [{ inlineData: image }] } }] });
    },
    { preconnect: fetchActual.preconnect },
  );
  await expect(editProductImage("Clean background", image)).resolves.toEqual(image);
});

test("reports provider rate limiting and missing configuration", async () => {
  globalThis.fetch = Object.assign(async () => new Response(null, { status: 429 }), {
    preconnect: fetchActual.preconnect,
  });
  await expect(generateText([], {}, "Draft")).rejects.toHaveProperty("status", 429);
  delete process.env["GEMINI_API_KEY"];
  expect(() => getGeminiKey()).toThrow("AI isn’t configured");
});
