import { createFileRoute } from "@tanstack/react-router";
import { readSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { photoIdPattern } from "@/lib/listing-photos";
import { takeRequestSlot } from "@/lib/exchange-usage.server";
import {
  photoErrorResponse,
  remainingPhotos,
  uploadListingPhoto,
} from "@/lib/listing-photos.server";

const signInRequired = () =>
  Response.json({ error: "Sign in to upload a photo." }, { status: 401 });

export const Route = createFileRoute("/api/listing-photos")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await readSupabaseAuth(request);
        if (!auth) return signInRequired();
        try {
          await takeRequestSlot(auth.userId, "photo-status");
          return Response.json(
            { remaining: await remainingPhotos(auth.userId) },
            {
              headers: { "Cache-Control": "private, no-store" },
            },
          );
        } catch (error) {
          return photoErrorResponse(error);
        }
      },
      POST: async ({ request }) => {
        const auth = await readSupabaseAuth(request);
        if (!auth) return signInRequired();
        const id = new URL(request.url).searchParams.get("id") ?? "";
        if (!photoIdPattern.test(id)) {
          return Response.json({ error: "Choose your photo again." }, { status: 400 });
        }
        try {
          await takeRequestSlot(auth.userId, "photo-upload");
          return Response.json(await uploadListingPhoto(request, auth.userId, id));
        } catch (error) {
          return photoErrorResponse(error);
        }
      },
    },
  },
});
