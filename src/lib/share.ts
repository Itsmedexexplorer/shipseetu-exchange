/** Optional public origin for canonical links and links copied from local previews. */
export const SITE_URL = (import.meta.env["VITE_PUBLIC_SITE_URL"] ?? "").replace(/\/+$/, "");

export function shareOrigin() {
  if (SITE_URL) return SITE_URL;
  return typeof window === "undefined" ? "" : window.location.origin;
}

export function productUrl(id: string) {
  return `${shareOrigin()}/product/${id}`;
}

/** Display a link without the protocol prefix. */
export function prettyUrl(url: string) {
  return url.replace(/^https?:\/\//, "");
}

export function qrUrl(url: string, size = 220) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(url)}`;
}
