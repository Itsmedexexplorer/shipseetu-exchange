import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { guestPreviewEnabled, readGuestPreview } from "@/lib/guest-preview.functions";

const isSignedIn = createIsomorphicFn()
  .server(async () => {
    const { getSupabaseServerClient } = await import("@/integrations/supabase/session.server");
    const { data } = await getSupabaseServerClient().auth.getUser();
    return Boolean(data.user && !data.user.is_anonymous);
  })
  .client(async () => {
    const { data } = await supabase.auth.getUser();
    return Boolean(data.user && !data.user.is_anonymous);
  });

export const Route = createFileRoute("/_authenticated")({
  ssr: "data-only",
  headers: () => ({ "Cache-Control": "private, no-store" }),
  beforeLoad: async ({ location }) => {
    const signedIn = isSupabaseConfigured() && (await isSignedIn());
    if (!signedIn && !(guestPreviewEnabled && (await readGuestPreview()))) {
      throw redirect({
        to: "/auth",
        search: { next: location.href },
        headers: { "Cache-Control": "private, no-store" },
      });
    }
  },
  component: () => <Outlet />,
});
