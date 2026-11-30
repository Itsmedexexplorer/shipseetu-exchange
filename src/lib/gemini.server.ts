type InlineData = { mimeType: string; data: string };
type InputPart = { text: string } | { inlineData: InlineData };
type OutputPart = { text?: string; inlineData?: InlineData; thought?: boolean };
type ModelKind = "text" | "image";

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const modelConfig = {
  text: { env: "GEMINI_TEXT_MODEL", fallback: "gemini-3.6-flash" },
  image: { env: "GEMINI_IMAGE_MODEL", fallback: "gemini-3.1-flash-image" },
};
export const fastLanguageModel = "gemini-3.5-flash-lite";

export function getGeminiKey() {
  const key = process.env["GEMINI_API_KEY"]?.trim();
  if (!key) throw new GeminiError("AI isn’t configured yet. You can continue by hand.", 503);
  return key;
}

async function generate(
  kind: ModelKind,
  parts: InputPart[],
  generationConfig: Record<string, unknown>,
  systemInstruction?: string,
  modelOverride?: string,
  timeoutMs = kind === "image" ? 60_000 : 35_000,
): Promise<OutputPart[]> {
  const key = getGeminiKey();

  const { env, fallback } = modelConfig[kind];
  const model = modelOverride || process.env[env]?.trim() || fallback;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig,
        ...(systemInstruction
          ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
          : {}),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new GeminiError("AI could not be reached. Please try again.", 502);
  }
  if (!response.ok) {
    console.warn(`Gemini ${kind} request returned HTTP ${response.status}`);
    if (response.status === 429) {
      throw new GeminiError("AI is temporarily busy. Please try again shortly.", 429);
    }
    throw new GeminiError("AI could not finish that request. Please try again.", 502);
  }

  const result = (await response.json()) as {
    candidates?: { content?: { parts?: OutputPart[] } }[];
  };
  return (result.candidates?.[0]?.content?.parts ?? []).filter((part) => !part.thought);
}

export async function generateText(
  parts: InputPart[],
  responseJsonSchema: Record<string, unknown>,
  systemInstruction: string,
  options?: { model?: string; rateLimitFallback?: string; timeoutMs?: number },
) {
  const config = { responseMimeType: "application/json", responseJsonSchema };
  const output = await generate(
    "text",
    parts,
    config,
    systemInstruction,
    options?.model,
    options?.timeoutMs,
  ).catch((error: unknown) => {
    const fallback = options?.rateLimitFallback;
    if (
      fallback &&
      fallback !==
        (options.model || process.env["GEMINI_TEXT_MODEL"]?.trim() || modelConfig.text.fallback) &&
      error instanceof GeminiError &&
      error.status === 429
    )
      return generate("text", parts, config, systemInstruction, fallback, options?.timeoutMs);
    throw error;
  });
  const text = output
    .map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!text) throw new GeminiError("AI did not return a result. Please try again.", 502);
  return JSON.parse(text) as unknown;
}

export async function editProductImage(prompt: string, image: InlineData) {
  const output = await generate("image", [{ text: prompt }, { inlineData: image }], {
    responseModalities: ["IMAGE"],
    imageConfig: { imageSize: "1K", aspectRatio: "4:3" },
  });
  const data = output.find((part) => part.inlineData?.mimeType.startsWith("image/"))?.inlineData;
  if (!data?.data) throw new GeminiError("AI did not return an image.", 502);
  return data;
}
