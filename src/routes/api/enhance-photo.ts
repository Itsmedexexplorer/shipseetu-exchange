import { createFileRoute } from "@tanstack/react-router";
import { readSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { takeRequestSlot } from "@/lib/exchange-usage.server";
import { photoIdPattern } from "@/lib/listing-photos";
import { cleanListingPhoto, photoErrorResponse, photoJson } from "@/lib/listing-photos.server";

export const Route = createFileRoute("/api/enhance-photo")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await readSupabaseAuth(request);
        if (!auth) return Response.json({ error: "Sign in to clean your photo." }, { status: 401 });
        try {
          await takeRequestSlot(auth.userId, "photo-clean");
          const { id } = await photoJson(request);
          if (typeof id !== "string" || !photoIdPattern.test(id)) {
            return Response.json({ error: "Upload a photo first." }, { status: 400 });
          }
          return Response.json({ image: await cleanListingPhoto(auth.userId, id) });
        } catch (error) {
          return photoErrorResponse(error);
        }
      },
    },
  },
});
