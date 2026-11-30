import { Buffer } from "node:buffer";
import { ExchangeApiError } from "./exchange-usage.server";

export function openAIImageKey() {
  return process.env["OPENAI_API_KEY"]?.trim();
}

export async function editWithOpenAI(
  key: string,
  prompt: string,
  original: { data: string; mimeType: string },
) {
  const body = new FormData();
  body.set("model", process.env["OPENAI_IMAGE_MODEL"]?.trim() || "gpt-image-2.5-sunburst");
  body.set("prompt", prompt);
  body.set("output_format", "jpeg");
  body.set("output_compression", "85");
  body.set(
    "image",
    new Blob([Buffer.from(original.data, "base64")], { type: original.mimeType }),
    "product.jpg",
  );

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body,
      signal: AbortSignal.timeout(100_000),
    });
  } catch {
    throw new ExchangeApiError("The photo studio did not respond. Retry or use the original.", 502);
  }
  if (!response.ok) {
    console.warn("OpenAI photo edit failed", {
      status: response.status,
      requestId: response.headers.get("x-request-id"),
    });
    if (response.status === 429) {
      throw new ExchangeApiError(
        "The photo studio is busy or out of provider quota. You can use the original.",
        429,
      );
    }
    throw new ExchangeApiError(
      "The photo studio could not clean this image. You can use the original.",
      502,
    );
  }

  const result = (await response.json()) as { data?: { b64_json?: string }[] };
  const data = result.data?.[0]?.b64_json;
  if (!data) throw new ExchangeApiError("The photo studio did not return an image.", 502);
  return { data, mimeType: "image/jpeg" };
}
