import { afterEach, describe, expect, test } from "bun:test";
import sharp from "sharp";
import {
  CloudflareImageError,
  editProductImage,
  requireCloudflareImage,
} from "../src/lib/cloudflare-image.server";
import { listingInstruction, studioPrompt } from "../src/lib/photo-prompts";

const realFetch = globalThis.fetch;
const environment = [
  "CLOUDFLARE_ACCOUNT_ID",
  "CLOUDFLARE_API_TOKEN",
  "CLOUDFLARE_IMAGE_MODEL",
] as const;
const original = Object.fromEntries(environment.map((name) => [name, process.env[name]]));

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const name of environment) {
    const value = original[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

async function fixture(width = 900, height = 1200) {
  return (
    await sharp({
      create: { width, height, channels: 3, background: { r: 174, g: 82, b: 42 } },
    })
      .jpeg()
      .toBuffer()
  ).toString("base64");
}

function configured() {
  process.env["CLOUDFLARE_ACCOUNT_ID"] = "fixture-account";
  process.env["CLOUDFLARE_API_TOKEN"] = "fixture-token";
  process.env["CLOUDFLARE_IMAGE_MODEL"] = "@cf/fixture/image";
}

describe("Cloudflare product-photo cleanup", () => {
  test("requests a production studio result without changing the physical item", () => {
    expect(studioPrompt).toContain("professional DSLR");
    expect(studioPrompt).toContain("immutable subject");
    expect(studioPrompt).toContain("true colour");
    expect(studioPrompt).toContain("every visible product detail");
    expect(studioPrompt).toContain("Improve only the photographic presentation");
    expect(studioPrompt).toContain("e-commerce hero setting that fits the visible product");
    expect(studioPrompt).toContain("Amazon-quality commercial catalog composition");
    expect(studioPrompt).toContain("never floating");
    expect(studioPrompt).toContain("never force a wooden table");
    expect(studioPrompt).toContain("not AI-generated");
  });

  test("cross-checks the product description against original and studio photos", () => {
    expect(listingInstruction).toContain("compare those observations field by field");
    expect(listingInstruction).toContain("authority for visible product identity");
    expect(listingInstruction).toContain("presentation evidence only");
    expect(listingInstruction).toContain("omit that disputed claim");
    expect(listingInstruction).toContain("reviewNote");
    expect(listingInstruction).toContain("Use mutually consistent evidence to fill");
  });

  test("requires server-side account credentials", () => {
    delete process.env["CLOUDFLARE_ACCOUNT_ID"];
    delete process.env["CLOUDFLARE_API_TOKEN"];
    expect(() => requireCloudflareImage()).toThrow("Photo cleanup isn’t configured");
  });

  test("sends a resized reference and requests a 4:3 studio image", async () => {
    configured();
    let endpoint = "";
    let form: FormData | undefined;
    globalThis.fetch = (async (input, init) => {
      endpoint = String(input);
      form = init?.body as FormData;
      return Response.json({ result: { image: "cleaned-fixture" } });
    }) as typeof fetch;

    const result = await editProductImage(
      "Replace only the background and preserve every product detail.",
      { mimeType: "image/jpeg", data: await fixture() },
    );

    expect(result).toEqual({ mimeType: "image/jpeg", data: "cleaned-fixture" });
    expect(endpoint).toBe(
      "https://api.cloudflare.com/client/v4/accounts/fixture-account/ai/run/@cf/fixture/image",
    );
    expect(form?.get("width")).toBe("1024");
    expect(form?.get("height")).toBe("768");
    expect(form?.get("prompt")).toContain("preserve every product detail");
    const reference = form?.get("input_image_0");
    expect(reference).toBeInstanceOf(File);
    const metadata = await sharp(Buffer.from(await (reference as File).arrayBuffer())).metadata();
    expect(Math.max(metadata.width ?? 0, metadata.height ?? 0)).toBeLessThanOrEqual(512);
  });

  test("returns a safe credential error without exposing the provider body", async () => {
    configured();
    globalThis.fetch = (async () =>
      new Response("secret provider detail", { status: 401 })) as typeof fetch;

    await expect(
      editProductImage("Preserve the item.", {
        mimeType: "image/jpeg",
        data: await fixture(64, 64),
      }),
    ).rejects.toEqual(new CloudflareImageError("Photo cleanup credentials need attention.", 503));
  });
});
