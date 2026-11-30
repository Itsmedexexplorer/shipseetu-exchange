import { Buffer } from "node:buffer";
import sharp from "sharp";

type InlineData = { mimeType: string; data: string };

export class CloudflareImageError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const fallbackModel = "@cf/black-forest-labs/flux-2-klein-9b";

function configuration() {
  const accountId = process.env["CLOUDFLARE_ACCOUNT_ID"]?.trim();
  const token = process.env["CLOUDFLARE_API_TOKEN"]?.trim();
  if (!accountId || !token) {
    throw new CloudflareImageError(
      "Photo cleanup isn’t configured yet. You can use the original.",
      503,
    );
  }
  return { accountId, token };
}

async function referenceJpeg(image: InlineData) {
  try {
    return await sharp(Buffer.from(image.data, "base64"))
      .rotate()
      .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new CloudflareImageError("The original photo could not be prepared for cleanup.", 400);
  }
}

export function requireCloudflareImage() {
  configuration();
}

export async function editProductImage(prompt: string, image: InlineData) {
  const { accountId, token } = configuration();
  const model = process.env["CLOUDFLARE_IMAGE_MODEL"]?.trim() || fallbackModel;
  const form = new FormData();
  form.append("prompt", prompt);
  form.append(
    "input_image_0",
    new File([await referenceJpeg(image)], "product.jpg", { type: "image/jpeg" }),
  );
  form.append("width", "1024");
  form.append("height", "768");
  form.append("guidance", "3.5");

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
        signal: AbortSignal.timeout(90_000),
      },
    );
  } catch {
    throw new CloudflareImageError("Photo cleanup could not be reached. Please try again.", 502);
  }
  if (!response.ok) {
    console.warn(`Cloudflare Workers AI image request returned HTTP ${response.status}`);
    if (response.status === 429) {
      throw new CloudflareImageError(
        "Photo cleanup is temporarily busy. Please try again shortly.",
        429,
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new CloudflareImageError("Photo cleanup credentials need attention.", 503);
    }
    throw new CloudflareImageError(
      "Photo cleanup could not finish. You can use the original.",
      502,
    );
  }

  const value = (await response.json()) as { result?: { image?: unknown } };
  const data = value.result?.image;
  if (typeof data !== "string" || !data) {
    throw new CloudflareImageError("Photo cleanup did not return an image.", 502);
  }
  return { mimeType: "image/jpeg", data };
}
