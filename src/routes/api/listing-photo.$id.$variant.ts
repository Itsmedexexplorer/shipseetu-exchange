import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { listingPhotoUrl, photoIdPattern } from "@/lib/listing-photos";
import { downloadListingPhoto, photoErrorResponse } from "@/lib/listing-photos.server";

export const Route = createFileRoute("/api/listing-photo/$id/$variant")({
  server: {
    handlers: {
      GET: async ({ params: { id, variant } }) => {
        if (!photoIdPattern.test(id) || (variant !== "original" && variant !== "studio")) {
          return new Response(null, { status: 404 });
        }
        try {
          const { data: owner, error } = await supabaseAdmin.rpc("exchange_public_photo_owner", {
            photo_url: listingPhotoUrl(id, variant),
          });
          if (error) return new Response(null, { status: 503 });
          if (!owner) return new Response(null, { status: 404 });
          const photo = await downloadListingPhoto(owner, id, variant);
          return new Response(photo.stream(), {
            headers: {
              "Content-Type": photo.type || "image/jpeg",
              "X-Content-Type-Options": "nosniff",
              "Cache-Control": "public, max-age=60, must-revalidate",
            },
          });
        } catch (error) {
          return photoErrorResponse(error);
        }
      },
    },
  },
});
