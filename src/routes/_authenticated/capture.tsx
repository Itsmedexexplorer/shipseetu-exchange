import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, ImagePlus, Minus, Plus } from "lucide-react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
import { useEffect, useRef, useState } from "react";
import demoPhoto from "@/assets/vase-before.jpg";
import { useShilp } from "@/lib/shilp-store";
import { listingPhotoFromFile, listingPhotoJpeg } from "@/lib/image";
import { listingPhotoRequest } from "@/lib/listing-photos";

export const Route = createFileRoute("/_authenticated/capture")({
  head: () => ({
    meta: [
      { title: "Capture your product — ShilpSetu" },
      {
        name: "description",
        content: "Take or upload one clear photo of your handmade product.",
      },
      { property: "og:title", content: "Capture your product" },
      { property: "og:description", content: "Place the product in good light." },
    ],
  }),
  component: CaptureScreen,
});

function CaptureScreen() {
  const { draft, patchDraft, guestPreview } = useShilp();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"photo" | "upload">("upload");
  const [cameraReady, setCameraReady] = useState(false);
  const [camError, setCamError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [cameraId, setCameraId] = useState("");
  const [activeCameraId, setActiveCameraId] = useState("");
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<{ id: string; image: string } | null>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  useEffect(() => {
    if (guestPreview) return;
    const controller = new AbortController();
    void listingPhotoRequest<{ remaining: number }>(
      "/api/listing-photos",
      undefined,
      controller.signal,
    )
      .then((result) => setRemaining(result.remaining))
      .catch(() => {});
    return () => controller.abort();
  }, [guestPreview]);

  useEffect(() => {
    if (mode !== "photo") return;
    let active = true;
    let stream: MediaStream | null = null;
    setCamError(false);
    setCameraReady(false);
    setZoom(1);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError(true);
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: cameraId
          ? { deviceId: { exact: cameraId } }
          : { facingMode: { ideal: "environment" } },
      })
      .then((value) => {
        if (!active) {
          value.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = value;
        if (videoRef.current) videoRef.current.srcObject = value;
        setActiveCameraId(value.getVideoTracks()[0]?.getSettings().deviceId ?? cameraId);
        void navigator.mediaDevices
          .enumerateDevices()
          .then((devices) => {
            if (active)
              setCameras(
                devices.filter((device) => device.kind === "videoinput" && device.deviceId),
              );
          })
          .catch(() => {
            /* The current camera still works without a device list. */
          });
      })
      .catch(() => {
        if (active) setCamError(true);
      });
    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [mode, cameraId]);

  const use = (src: string, photoId: string | null = null) => {
    patchDraft({ photo: src, originalPhoto: src, photoId, enhanced: false, reviewNote: "" });
    void navigate({ to: "/studio" });
  };

  const upload = async (prepare?: () => string | Promise<string>) => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
      if (prepare) {
        pending.current = null;
        const image = await prepare();
        if (controller.signal.aborted) return;
        if (guestPreview || !navigator.onLine) {
          use(image);
          return;
        }
        pending.current = { id: crypto.randomUUID(), image };
      }
      const photo = pending.current;
      if (!photo) return;
      const result = await listingPhotoRequest<{ id: string; remaining: number }>(
        `/api/listing-photos?id=${photo.id}`,
        { image: photo.image },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setRemaining(result.remaining);
      use(photo.image, result.id);
    } catch (err) {
      if (!controller.signal.aborted) {
        if (!navigator.onLine && pending.current) {
          use(pending.current.image);
          return;
        }
        setError(err instanceof Error ? err.message : "Couldn’t upload your photo. Try again.");
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  const shoot = () => {
    const v = videoRef.current;
    if (camError) return fileRef.current?.click();
    if (!v?.videoWidth) return;
    void upload(() => listingPhotoJpeg(v, zoom));
  };

  const onFile = (f: File | undefined) => {
    if (!f) return;
    void upload(() => listingPhotoFromFile(f));
  };

  const changeZoom = (value: number) =>
    setZoom(Math.min(3, Math.max(1, Math.round(value * 10) / 10)));

  return (
    <Screen>
      <TopBar
        title="Photo"
        onBack={() => void navigate({ to: draft.transcript.trim() ? "/voice" : "/home" })}
      />
      <div className="flex flex-1 flex-col justify-center gap-6 px-6 py-8">
        <h1 className="text-4xl leading-tight font-bold text-forest">Add a photo</h1>
        {remaining !== null ? (
          <p className="text-sm text-forest/75" role="status">
            {remaining
              ? `${remaining} of 3 photos left today`
              : "Daily limit reached. Resets at midnight IST."}
          </p>
        ) : null}
        {mode === "photo" && !camError ? (
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-forest-deep">
            <video
              ref={videoRef}
              muted
              autoPlay
              playsInline
              onCanPlay={() => setCameraReady(true)}
              className="size-full object-cover"
              style={{ transform: `scale(${zoom})` }}
            />
          </div>
        ) : null}
        {mode === "photo" && cameras.length > 1 ? (
          <label className="flex items-center justify-between gap-3 text-sm font-semibold text-forest">
            Camera lens
            <select
              value={cameraId || activeCameraId}
              disabled={busy}
              className="min-h-11 min-w-0 max-w-[70%] rounded-full border border-forest/25 bg-ivory px-3"
              onChange={(event) => {
                setCameraReady(false);
                setCameraId(event.target.value);
              }}
            >
              {!cameraId && !activeCameraId ? <option value="">Default camera</option> : null}
              {cameras.map((camera, index) => (
                <option key={camera.deviceId} value={camera.deviceId}>
                  {camera.label || `Camera ${index + 1}`}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {mode === "photo" && !camError ? (
          <fieldset disabled={!cameraReady || busy} className="flex items-center gap-3 text-forest">
            <button
              type="button"
              aria-label="Zoom out"
              disabled={zoom <= 1}
              onClick={() => changeZoom(zoom - 0.2)}
              className="press grid size-11 shrink-0 place-items-center rounded-full border border-forest/25 disabled:opacity-45"
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <input
              type="range"
              aria-label="Camera zoom"
              aria-valuetext={`${zoom.toFixed(1)} times`}
              min={1}
              max={3}
              step={0.1}
              value={zoom}
              onChange={(event) => changeZoom(event.currentTarget.valueAsNumber)}
              className="min-w-0 flex-1 accent-forest"
            />
            <button
              type="button"
              aria-label="Zoom in"
              disabled={zoom >= 3}
              onClick={() => changeZoom(zoom + 0.2)}
              className="press grid size-11 shrink-0 place-items-center rounded-full border border-forest/25 disabled:opacity-45"
            >
              <Plus size={18} aria-hidden="true" />
            </button>
            <span className="w-9 text-right text-sm font-bold tabular-nums">
              {zoom.toFixed(1)}×
            </span>
          </fieldset>
        ) : null}
        {camError ? (
          <p role="status" className="text-forest">
            Camera unavailable. Choose a photo instead.
          </p>
        ) : null}
        {mode === "photo" && !camError ? (
          <Btn
            onClick={shoot}
            disabled={!cameraReady || busy || remaining === 0}
            icon={<Camera size={20} aria-hidden="true" />}
          >
            {busy ? "Uploading…" : "Take photo"}
          </Btn>
        ) : (
          <Btn
            onClick={() => fileRef.current?.click()}
            disabled={busy || remaining === 0}
            icon={<ImagePlus size={20} aria-hidden="true" />}
          >
            {busy ? "Uploading…" : "Choose a photo"}
          </Btn>
        )}
        {error ? (
          <p role="alert" className="text-sm text-terracotta-deep">
            {error}
          </p>
        ) : null}
        {error && pending.current ? (
          <Btn variant="outline" disabled={busy} onClick={() => void upload()}>
            Retry upload
          </Btn>
        ) : null}
        <div className="flex flex-wrap justify-center gap-x-5 text-sm font-semibold text-forest">
          {mode === "photo" && !camError ? (
            <button
              className="press min-h-11 underline underline-offset-4"
              type="button"
              disabled={busy || remaining === 0}
              onClick={() => fileRef.current?.click()}
            >
              Upload instead
            </button>
          ) : mode === "upload" ? (
            <button
              className="press min-h-11 underline underline-offset-4"
              type="button"
              onClick={() => setMode("photo")}
            >
              Use camera
            </button>
          ) : null}
          {guestPreview ? (
            <button
              className="press min-h-11 underline underline-offset-4"
              type="button"
              onClick={() => use(demoPhoto)}
            >
              Use sample
            </button>
          ) : null}
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          onFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
    </Screen>
  );
}
