import { supabase } from "@/integrations/supabase/client";

export type PhotoVariant = "original" | "studio";
export const photoIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const listingPhotoUrl = (id: string, variant: PhotoVariant) =>
  `/api/listing-photo/${id}/${variant}`;

export async function listingPhotoRequest<T>(path: string, body?: object, signal?: AbortSignal) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Sign in to use your listing photos.");
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    ...(signal ? { signal } : {}),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(typeof data?.error === "string" ? data.error : "Couldn’t load your photo.");
  }
  return data as T;
}
