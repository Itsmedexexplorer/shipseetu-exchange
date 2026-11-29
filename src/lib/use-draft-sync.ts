import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Draft } from "./shilp-store";
import { listingPhotoRequest } from "./listing-photos";

const schema = z
  .object({
    listingId: z.string().max(80).nullable(),
    photoId: z.string().uuid().nullable(),
    enhanced: z.boolean(),
    transcript: z.string().max(2000),
    title: z.string().max(80),
    description: z.string().max(800),
    category: z.string().max(80),
    material: z.string().max(80),
    craft: z.string().max(80),
    origin: z.string().max(80).optional(),
    spokenLanguage: z.enum(["en", "hi", "kn", "ta", "te", "mr"]).optional(),
    price: z.string().max(7),
    keywords: z.array(z.string().max(80)).max(12),
    stockCount: z.number().int().min(0).max(99_999).nullable().optional(),
    costs: z.object({
      material: z.string(),
      labour: z.string(),
      other: z.string(),
      days: z.string(),
    }),
  })
  .strict();

export function useDraftSync(
  owner: string | null,
  profileId: string,
  draft: Draft,
  patch: (snapshot: Partial<Draft>) => void,
) {
  const [status, setStatus] = useState<
    "idle" | "offline" | "syncing" | "synced" | "error" | "conflict"
  >("idle");
  const patchRef = useRef(patch);
  patchRef.current = patch;
  const scope = owner ? `${owner}:${profileId}` : "";
  const state = useRef({
    scope: "",
    signature: "",
    revision: 0,
    wrote: "",
    checked: false,
    photoUpload: null as { source: string; id: string } | null,
  });
  const { photo, originalPhoto, reviewNote: _note, ...data } = draft;
  const normalized = schema.safeParse(data);
  const signature = JSON.stringify(normalized.success ? normalized.data : data);
  const populated = Boolean(
    draft.title || draft.description || draft.transcript || draft.price || draft.photoId || photo,
  );

  useEffect(() => {
    if (!owner) {
      setStatus("idle");
      return;
    }
    const entry =
      state.current.scope === scope
        ? state.current
        : {
            scope,
            signature: "",
            revision: 0,
            wrote: "",
            checked: false,
            photoUpload: null,
          };
    state.current = entry;
    const metadataKey = `shilpsetu-draft-revision:${scope}`;
    const fingerprint = (value: string) => {
      let hash = 2166136261;
      for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
      return hash >>> 0;
    };
    const remember = (value: string, revision: number) => {
      try {
        localStorage.setItem(metadataKey, JSON.stringify({ hash: fingerprint(value), revision }));
      } catch {
        /* Browser storage may be unavailable. */
      }
    };
    if (entry.signature !== signature) {
      entry.signature = signature;
      try {
        const stored: unknown = JSON.parse(localStorage.getItem(metadataKey) ?? "null");
        const meta = z.object({ hash: z.number(), revision: z.number().int() }).safeParse(stored);
        entry.revision =
          meta.success && meta.data.hash === fingerprint(signature)
            ? meta.data.revision
            : Math.max(Date.now(), entry.revision + 1);
      } catch {
        entry.revision = Math.max(Date.now(), entry.revision + 1);
      }
      if (populated || entry.checked) remember(signature, entry.revision);
    }
    const revision = entry.revision;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const alive = () => !controller.signal.aborted;
    async function sync() {
      if (!navigator.onLine) {
        setStatus("offline");
        return;
      }
      if (entry.wrote === signature && !(photo && !draft.photoId)) return;
      if (!populated && entry.checked && !entry.wrote) return;
      setStatus("syncing");
      try {
        const { data: user } = await supabase.auth.getUser();
        if (!alive() || user.user?.id !== owner) return;
        if (!entry.checked) {
          const { data: saved, error } = await supabase
            .from("artisan_draft_backups")
            .select("draft, edited_at")
            .eq("owner", owner!)
            .eq("profile_id", profileId)
            .abortSignal(controller.signal)
            .maybeSingle();
          if (error) throw error;
          if (!alive()) return;
          entry.checked = true;
          if (saved && !populated) {
            const restored = schema.safeParse(saved.draft);
            if (restored.success) {
              entry.wrote = JSON.stringify(restored.data);
              remember(entry.wrote, saved.edited_at);
              const { origin, stockCount, spokenLanguage, ...fields } = restored.data;
              const pictures = fields.photoId
                ? await listingPhotoRequest<{ image: string; original: string }>(
                    `/api/listing-photos?id=${fields.photoId}&variant=${fields.enhanced ? "studio" : "original"}`,
                    undefined,
                    controller.signal,
                  ).catch(() => null)
                : null;
              if (!alive()) return;
              patchRef.current({
                ...fields,
                ...(pictures ? { photo: pictures.image, originalPhoto: pictures.original } : {}),
                ...(origin === undefined ? {} : { origin }),
                ...(stockCount === undefined ? {} : { stockCount }),
                ...(spokenLanguage === undefined ? {} : { spokenLanguage }),
              });
              setStatus("synced");
              return;
            }
          }
          if (saved?.edited_at === revision && !(photo && !draft.photoId)) {
            entry.wrote = signature;
            setStatus("synced");
            return;
          }
          if (!saved && !populated) {
            setStatus("idle");
            return;
          }
        }
        if (photo && !draft.photoId && photo.startsWith("data:image/")) {
          const source = originalPhoto ?? photo;
          if (entry.photoUpload?.source !== source) {
            entry.photoUpload = { source, id: crypto.randomUUID() };
          }
          const uploaded = await listingPhotoRequest<{ id: string }>(
            `/api/listing-photos?id=${entry.photoUpload.id}`,
            { image: source },
            controller.signal,
          );
          if (!alive()) return;
          entry.photoUpload = null;
          patchRef.current({ photoId: uploaded.id });
          return;
        }
        const snapshot: unknown = JSON.parse(signature);
        const parsed = schema.safeParse(snapshot);
        if (!parsed.success) throw new Error("Draft validation failed.");
        const { data: saved, error } = await supabase
          .rpc("sync_artisan_draft", { pid: profileId, revision, snapshot: parsed.data })
          .abortSignal(controller.signal);
        if (!alive()) return;
        if (error) throw error;
        if (!saved) {
          setStatus("conflict");
          return;
        }
        entry.wrote = signature;
        setStatus("synced");
      } catch {
        if (alive()) setStatus(navigator.onLine ? "error" : "offline");
      }
    }
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void sync(), 1600);
    };
    const offline = () => setStatus("offline");
    window.addEventListener("online", schedule);
    window.addEventListener("offline", offline);
    schedule();
    return () => {
      clearTimeout(timer);
      controller.abort();
      window.removeEventListener("online", schedule);
      window.removeEventListener("offline", offline);
    };
  }, [owner, profileId, scope, signature, populated, photo, originalPhoto, draft.photoId]);
  return status;
}
