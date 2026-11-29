import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, Images, SwitchCamera } from "lucide-react";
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
  const [review, setReview] = useState<{
    id: string;
    image: string;
    source: "camera" | "gallery";
  } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [camError, setCamError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [cameraId, setCameraId] = useState("");
  const [activeCameraId, setActiveCameraId] = useState("");
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  useEffect(() => {
    if (window.matchMedia("(pointer: coarse) and (max-width: 767px)").matches) setMode("photo");
  }, []);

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
    if (mode !== "photo" || review) return;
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
  }, [mode, cameraId, review, cameraAttempt]);

  const use = (src: string, photoId: string | null = null) => {
    patchDraft({ photo: src, originalPhoto: src, photoId, enhanced: false, reviewNote: "" });
    void navigate({ to: "/studio" });
  };

  const upload = async () => {
    if (!review || active.current || remaining === 0) return;
    if (guestPreview) {
      use(review.image);
      return;
    }
    const photo = review;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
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
        setError(err instanceof Error ? err.message : "Couldn’t upload your photo. Try again.");
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  const shoot = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !cameraReady) return;
    setError("");
    try {
      setReview({
        id: crypto.randomUUID(),
        image: listingPhotoJpeg(video, zoom, video.clientWidth / video.clientHeight),
        source: "camera",
      });
    } catch {
      setError("Couldn’t take the photo. Try again.");
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file || preparing || busy) return;
    setPreparing(true);
    setError("");
    try {
      const image = await listingPhotoFromFile(file);
      setReview({ id: crypto.randomUUID(), image, source: "gallery" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t open that photo.");
    } finally {
      setPreparing(false);
    }
  };

  const retake = () => {
    setError("");
    if (review?.source === "gallery") {
      fileRef.current?.click();
      return;
    }
    setReview(null);
  };

  const goBack = () => {
    if (review) {
      setReview(null);
      setError("");
      return;
    }
    void navigate({ to: draft.transcript.trim() ? "/voice" : "/home" });
  };

  const switchCamera = () => {
    const index = cameras.findIndex((camera) => camera.deviceId === (activeCameraId || cameraId));
    const next = cameras[(index + 1) % cameras.length];
    if (!next) return;
    setCameraReady(false);
    setCameraId(next.deviceId);
  };

  const camera = mode === "photo" && !camError && !review;
  const atLimit = remaining === 0;

  return (
    <Screen tone={camera ? "black" : "ivory"} className="min-h-[100dvh]">
      <TopBar
        title={camera ? "Camera" : "Photo"}
        dark={camera}
        onBack={() => {
          if (!busy && !preparing) goBack();
        }}
      />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
        {review ? (
          <>
            <h1 className="text-center text-3xl font-bold">Review photo</h1>
            <img
              src={review.image}
              alt="Your product photo"
              className="photo-review-enter mx-auto min-h-0 w-full max-h-[58dvh] rounded-3xl object-contain"
            />
            <div className="mt-auto grid grid-cols-2 gap-3 pt-2">
              <Btn variant="outline" onClick={retake} disabled={busy || preparing}>
                {review.source === "camera" ? "Retake" : "Choose another"}
              </Btn>
              <Btn onClick={() => void upload()} disabled={busy || preparing || atLimit}>
                {busy ? "Uploading…" : error ? "Retry upload" : "Use photo"}
              </Btn>
            </div>
          </>
        ) : camera ? (
          <>
            <div className="relative mx-auto aspect-[3/4] max-h-[65dvh] w-full overflow-hidden rounded-2xl bg-neutral-900 sm:aspect-[4/3]">
              <video
                ref={videoRef}
                muted
                autoPlay
                playsInline
                onCanPlay={() => setCameraReady(true)}
                className="size-full object-cover"
                style={{ transform: `scale(${zoom})` }}
              />
              {!cameraReady ? (
                <p
                  role="status"
                  className="absolute inset-0 grid place-items-center text-sm text-white/80"
                >
                  Opening camera…
                </p>
              ) : (
                <div aria-hidden="true" className="pointer-events-none absolute inset-6">
                  <span className="absolute top-0 left-0 size-7 rounded-tl-lg border-t-2 border-l-2 border-white/85" />
                  <span className="absolute top-0 right-0 size-7 rounded-tr-lg border-t-2 border-r-2 border-white/85" />
                  <span className="absolute bottom-0 left-0 size-7 rounded-bl-lg border-b-2 border-l-2 border-white/85" />
                  <span className="absolute right-0 bottom-0 size-7 rounded-br-lg border-r-2 border-b-2 border-white/85" />
                </div>
              )}
              <fieldset
                aria-label="Camera zoom"
                disabled={!cameraReady || preparing}
                className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-black/80 p-1"
              >
                {[1, 2, 3].map((level) => (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={zoom === level}
                    className={`press grid size-11 place-items-center rounded-full text-sm font-semibold ${zoom === level ? "bg-[#faf4ea] text-neutral-900" : "text-white"}`}
                    onClick={() => setZoom(level)}
                  >
                    {level}×
                  </button>
                ))}
              </fieldset>
            </div>
            <div className="grid grid-cols-3 items-center justify-items-center">
              <button
                type="button"
                className="press flex min-h-11 flex-col items-center justify-center gap-1 px-3 text-xs"
                disabled={preparing || atLimit}
                onClick={() => fileRef.current?.click()}
              >
                <Images size={23} aria-hidden="true" />
                Gallery
              </button>
              <button
                type="button"
                aria-label="Take photo"
                disabled={!cameraReady || preparing || atLimit}
                onClick={shoot}
                className="press grid size-[4.5rem] place-items-center rounded-full border-2 border-white disabled:opacity-40"
              >
                <span aria-hidden="true" className="size-[3.65rem] rounded-full bg-[#faf4ea]" />
              </button>
              {cameras.length > 1 ? (
                <button
                  type="button"
                  aria-label="Switch camera"
                  disabled={!cameraReady || preparing}
                  onClick={switchCamera}
                  className="press grid size-12 place-items-center rounded-full"
                >
                  <SwitchCamera size={24} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col justify-center gap-4 py-6 text-center">
            <h1 className="text-4xl font-bold">Add a photo</h1>
            {camError ? <p role="status">Camera unavailable. Choose a photo instead.</p> : null}
            <Btn onClick={() => fileRef.current?.click()} disabled={preparing || atLimit}>
              {preparing ? "Opening photo…" : "Choose a photo"}
            </Btn>
            <Btn
              variant="outline"
              disabled={preparing || atLimit}
              icon={<Camera size={20} aria-hidden="true" />}
              onClick={() => {
                setCamError(false);
                setCameraId("");
                setMode("photo");
                setError("");
                setCameraAttempt((attempt) => attempt + 1);
              }}
            >
              {camError ? "Try camera again" : "Use camera"}
            </Btn>
          </div>
        )}
        {atLimit ? (
          <p role="status" className="text-center text-sm">
            Daily limit reached. Resets at midnight IST.
          </p>
        ) : review && remaining !== null ? (
          <p className="text-center text-sm opacity-75">{remaining} of 3 photos left today</p>
        ) : null}
        {error ? (
          <p role="alert" className="text-center text-sm">
            {error}
          </p>
        ) : null}
        {guestPreview && !review ? (
          <button
            type="button"
            className="press min-h-11 text-sm underline underline-offset-4"
            onClick={() => use(demoPhoto)}
          >
            Use sample
          </button>
        ) : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          void onFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
    </Screen>
  );
}
