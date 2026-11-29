import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import { readPublicConfig } from "@/integrations/supabase/public-config";

const cookieName = "shilpsetu_guest_preview";

export const guestPreviewEnabled =
  (import.meta.env.DEV && import.meta.env["VITE_ENABLE_GUEST_LOGIN"] !== "false") ||
  readPublicConfig().demoMode;

function localPreviewAllowed() {
  if (!guestPreviewEnabled) return false;
  return (
    readPublicConfig().demoMode ||
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(getRequest().url).hostname)
  );
}

export const readGuestPreview = createServerFn({ method: "GET" }).handler(
  () => localPreviewAllowed() && getCookie(cookieName) === "1",
);

export const startGuestPreview = createServerFn({ method: "POST" }).handler(() => {
  if (!localPreviewAllowed()) return false;
  setCookie(cookieName, "1", {
    httpOnly: true,
    sameSite: "strict",
    maxAge: 8 * 60 * 60,
    path: "/",
  });
  return true;
});

export const endGuestPreview = createServerFn({ method: "POST" }).handler(() => {
  if (localPreviewAllowed()) deleteCookie(cookieName, { path: "/" });
});
