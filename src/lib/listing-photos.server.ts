import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ExchangeApiError } from "./exchange-usage.server";
import { editProductImage, GeminiError, getGeminiKey } from "./gemini.server";
import type { PhotoVariant } from "./listing-photos";

const maxPhotoBytes = 4_000_000;
const bucket = () => supabaseAdmin.storage.from("listing-photos");
const photoPath = (userId: string, id: string, variant: PhotoVariant) =>
  `${userId}/${id}/${variant}`;
export const photoLimitMessage = "You’ve used all 3 photos today. Uploads reset at midnight IST.";

export function photoErrorResponse(error: unknown) {
  if (error instanceof ExchangeApiError || error instanceof GeminiError) {
    return Response.json(
      { error: error.message },
      {
        status: error.status,
        ...(error instanceof ExchangeApiError && error.retryAfter
          ? { headers: { "Retry-After": String(error.retryAfter) } }
          : {}),
      },
    );
  }
  return Response.json({ error: "The photo service is temporarily unavailable." }, { status: 503 });
}

export async function photoJson(request: Request, limit = 512): Promise<Record<string, unknown>> {
  if (!request.body || Number(request.headers.get("content-length")) > limit) {
    throw new ExchangeApiError("The photo request is too large.", 413);
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let json = "";
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new ExchangeApiError("The photo request is too large.", 413);
      }
      json += decoder.decode(chunk.value, { stream: true });
    }
    const value: unknown = JSON.parse(json + decoder.decode());
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch (error) {
    if (error instanceof ExchangeApiError) throw error;
  } finally {
    reader.releaseLock();
  }
  throw new ExchangeApiError("Couldn’t read the photo request.", 400);
}

export async function remainingPhotos(userId: string) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const { count, error } = await supabaseAdmin
    .from("exchange_listing_photos")
    .select("id", { count: "exact", head: true })
    .eq("owner", userId)
    .eq("upload_day", today);
  if (error) throw new ExchangeApiError("Couldn’t check today’s photo allowance.", 503);
  return Math.max(0, 3 - (count ?? 0));
}

function photoBytes(image: unknown) {
  const match =
    typeof image === "string" && /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
  const base64 = match ? match[1] : undefined;
  if (!base64) throw new ExchangeApiError("Choose a valid photo.", 400);
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > maxPhotoBytes) throw new ExchangeApiError("That photo is too large.", 413);
  if (
    bytes.length < 5 ||
    bytes[0] !== 0xff ||
    bytes[1] !== 0xd8 ||
    bytes[2] !== 0xff ||
    bytes.at(-2) !== 0xff ||
    bytes.at(-1) !== 0xd9 ||
    bytes.toString("base64") !== base64
  ) {
    throw new ExchangeApiError("Choose a valid JPEG photo.", 400);
  }
  return bytes;
}

export async function uploadListingPhoto(request: Request, userId: string, id: string) {
  const { image, studioImage } = await photoJson(request, Math.ceil(maxPhotoBytes / 3) * 8 + 200);
  const bytes = photoBytes(image);
  const studio = studioImage === undefined ? null : photoBytes(studioImage);
  const { data: remaining, error } = await supabaseAdmin.rpc("exchange_reserve_photo", {
    account_id: userId,
    photo_id: id,
    image_hash: createHash("sha256").update(bytes).digest("hex"),
  });
  if (error || remaining === null)
    throw new ExchangeApiError("Couldn’t reserve the photo. Try again.", 503);
  if (remaining === -1) throw new ExchangeApiError(photoLimitMessage, 429);
  if (remaining === -2)
    throw new ExchangeApiError("This upload has changed. Choose your photo again.", 409);

  const { error: uploadError } = await bucket().upload(photoPath(userId, id, "original"), bytes, {
    contentType: "image/jpeg",
    upsert: true,
  });
  if (uploadError)
    throw new ExchangeApiError("Couldn’t store your photo. Retry the same upload.", 503);
  if (studio) {
    const path = photoPath(userId, id, "studio");
    const { error: studioError } = await bucket().upload(path, studio, { contentType: "image/jpeg" });
    if (studioError) {
      const { data } = await bucket().download(path);
      if (!data || !Buffer.from(await data.arrayBuffer()).equals(studio)) {
        throw new ExchangeApiError("Couldn’t store the studio photo. Retry the same photo.", 503);
      }
    }
  }
  const { error: updateError } = await supabaseAdmin
    .from("exchange_listing_photos")
    .update({ uploaded: true, ...(studio ? { cleaned: true } : {}) })
    .eq("id", id)
    .eq("owner", userId);
  if (updateError)
    throw new ExchangeApiError("Couldn’t finish the upload. Retry the same photo.", 503);
  return { id, remaining };
}

export async function downloadListingPhoto(userId: string, id: string, variant: PhotoVariant) {
  const { data, error } = await bucket().download(photoPath(userId, id, variant));
  if (error || !data) throw new ExchangeApiError("Couldn’t load the saved photo.", 502);
  return data;
}

async function inlinePhoto(blob: Blob) {
  return {
    mimeType: blob.type || "image/jpeg",
    data: Buffer.from(await blob.arrayBuffer()).toString("base64"),
  };
}

const asDataUrl = async (blob: Blob) => {
  const { mimeType, data } = await inlinePhoto(blob);
  return `data:${mimeType};base64,${data}`;
};

async function photoRecord(userId: string, id: string) {
  const { data, error } = await supabaseAdmin
    .from("exchange_listing_photos")
    .select("uploaded,cleaned")
    .eq("id", id)
    .eq("owner", userId)
    .maybeSingle();
  if (error) throw new ExchangeApiError("Couldn’t check the saved photo.", 503);
  if (!data?.uploaded) throw new ExchangeApiError("Upload a photo first.", 404);
  return data;
}

export async function listingPhotoInputs(userId: string, id: string, useStudio: boolean) {
  const { cleaned } = await photoRecord(userId, id);
  const [original, studio] = await Promise.all([
    downloadListingPhoto(userId, id, "original").then(inlinePhoto),
    useStudio && cleaned ? downloadListingPhoto(userId, id, "studio").then(inlinePhoto) : null,
  ]);
  return { original, studio };
}

const studioPrompt =
  "Edit this exact photo for a product marketplace. Replace only the background with a seamless " +
  "warm off-white matte surface, soft directional studio light, and a faint natural contact shadow. " +
  "Keep the original camera angle and the entire product visible with breathing room. Preserve its " +
  "silhouette, proportions, colour, surface texture, hand-painted marks, writing, wear, and every " +
  "visible detail. Keep the item tack-sharp. Do not redraw, smooth, retouch, or recolour the product. " +
  "Do not add props, text, watermarks, or reflections.";

export async function cleanListingPhoto(userId: string, id: string) {
  const { cleaned } = await photoRecord(userId, id);
  if (cleaned) return asDataUrl(await downloadListingPhoto(userId, id, "studio"));

  getGeminiKey();
  const { data: claim, error } = await supabaseAdmin.rpc("exchange_claim_photo_edit", {
    account_id: userId,
    photo_id: id,
  });
  if (error?.code === "PT429") {
    throw new ExchangeApiError(
      "You’ve reached today’s photo cleanup limit. Try again after midnight IST.",
      429,
    );
  }
  if (error) throw new ExchangeApiError("Couldn’t start the photo studio.", 503);
  if (!claim)
    throw new ExchangeApiError(
      "This photo is being cleaned or has reached its retry limit. You can use the original.",
      429,
    );

  try {
    const original = await inlinePhoto(await downloadListingPhoto(userId, id, "original"));
    const studio = await editProductImage(studioPrompt, original);
    const bytes = Buffer.from(studio.data, "base64");
    if (
      bytes.length > maxPhotoBytes ||
      !["image/jpeg", "image/png", "image/webp"].includes(studio.mimeType)
    ) {
      throw new ExchangeApiError(
        "The studio returned an unsupported photo. You can use the original.",
        502,
      );
    }
    const { error: uploadError } = await bucket().upload(photoPath(userId, id, "studio"), bytes, {
      contentType: studio.mimeType,
      upsert: true,
    });
    if (uploadError) throw new ExchangeApiError("Couldn’t store the studio photo.", 503);
    const { error: updateError } = await supabaseAdmin
      .from("exchange_listing_photos")
      .update({ cleaned: true, edit_started_at: null })
      .eq("id", id)
      .eq("owner", userId)
      .eq("edit_started_at", claim);
    if (updateError) throw new ExchangeApiError("Couldn’t finish the studio photo.", 503);
    return `data:${studio.mimeType};base64,${studio.data}`;
  } catch (error) {
    await supabaseAdmin
      .from("exchange_listing_photos")
      .update({ edit_started_at: null })
      .eq("id", id)
      .eq("owner", userId)
      .eq("edit_started_at", claim);
    throw error;
  }
}
