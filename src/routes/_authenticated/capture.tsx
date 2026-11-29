import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, Images, SwitchCamera } from "lucide-react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
import { useEffect, useRef, useState } from "react";
import demoPhoto from "@/assets/vase-before.jpg";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";
import { listingPhotoFromFile, listingPhotoJpeg } from "@/lib/image";
import { listingPhotoRequest } from "@/lib/listing-photos";
import { haptic } from "@/lib/haptics";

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
  const t = useT();
  const { draft, patchDraft, guestPreview } = useShilp();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nativeRef = useRef<HTMLInputElement>(null);
  const [handheld, setHandheld] = useState(false);
  const [mode, setMode] = useState<"photo" | "upload">("upload");
  const [review, setReview] = useState<{
    id: string;
    image: string;
    source: "camera" | "native" | "gallery";
  } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [camError, setCamError] = useState(false);

  const [cameraId, setCameraId] = useState("");
  const [activeCameraId, setActiveCameraId] = useState("");
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  useEffect(() => {
    setHandheld(window.matchMedia("(any-pointer: coarse)").matches);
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
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError(true);
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: {
          ...(cameraId
            ? { deviceId: { exact: cameraId } }
            : { facingMode: { ideal: "environment" } }),
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      })
      .then((value) => {
        if (!active) {
          value.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = value;
        if (videoRef.current) videoRef.current.srcObject = value;
        const track = value.getVideoTracks()[0];
        setActiveCameraId(track?.getSettings().deviceId ?? cameraId);
        const capabilities = track?.getCapabilities?.() as
          (MediaTrackCapabilities & { focusMode?: string[] }) | undefined;
        if (track && capabilities?.focusMode?.includes("continuous")) {
          const autofocus = { focusMode: "continuous" } as MediaTrackConstraintSet;
          void track.applyConstraints({ advanced: [autofocus] }).catch(() => {});
        }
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
    if (!review || active.current) return;
    if (guestPreview || !navigator.onLine) {
      use(review.image);
      return;
    }
    if (remaining === 0) return;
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
        if (!navigator.onLine) {
          use(photo.image);
          return;
        }
        setError(err instanceof Error ? err.message : t("capture.uploadError"));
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
        image: listingPhotoJpeg(video),
        source: "camera",
      });
      haptic("capture");
    } catch {
      setError(t("capture.takeError"));
    }
  };

  const onFile = async (file: File | undefined, source: "native" | "gallery") => {
    if (!file || preparing || busy) return;
    setPreparing(true);
    setError("");
    try {
      const image = await listingPhotoFromFile(file);
      setReview({ id: crypto.randomUUID(), image, source });
      if (source === "native") haptic("capture");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("capture.openError"));
    } finally {
      setPreparing(false);
    }
  };

  const retake = () => {
    haptic();
    setError("");
    if (review?.source === "native") {
      nativeRef.current?.click();
      return;
    }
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
    haptic();
    setCameraReady(false);
    setCameraId(next.deviceId);
  };

  const camera = !review;
  const showVideo = mode === "photo" && !camError;
  const useNativeShutter = handheld && !showVideo;
  const openCamera = () => {
    haptic();
    setCamError(false);
    setCameraId("");
    setMode("photo");
    setError("");
    setCameraAttempt((attempt) => attempt + 1);
  };
  const atLimit = remaining === 0;

  return (
    <Screen tone={camera ? "black" : "ivory"} className="min-h-[100dvh]">
      <TopBar
        title={camera ? t("capture.camera") : t("capture.photo")}
        dark={camera}
        onBack={() => {
          if (!busy && !preparing) goBack();
        }}
      />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
        {review ? (
          <>
            <h1 className="text-center text-3xl font-bold">{t("capture.review")}</h1>
            <img
              src={review.image}
              alt={t("capture.productPhoto")}
              className="photo-review-enter mx-auto min-h-0 w-full max-h-[58dvh] rounded-3xl object-contain"
            />
            <div className="mt-auto grid grid-cols-2 gap-3 pt-2">
              <Btn variant="outline" onClick={retake} disabled={busy || preparing}>
                {review.source === "gallery" ? t("capture.another") : t("capture.retake")}
              </Btn>
              <Btn
                onClick={() => {
                  haptic();
                  void upload();
                }}
                disabled={busy || preparing || atLimit}
              >
                {busy
                  ? t("capture.uploading")
                  : error
                    ? t("capture.retryUpload")
                    : t("capture.use")}
              </Btn>
            </div>
          </>
        ) : (
          <>
            <div className="relative mx-auto aspect-[3/4] max-h-[65dvh] w-full overflow-hidden rounded-2xl bg-neutral-900 sm:aspect-[4/3]">
              {showVideo ? (
                <>
                  <video
                    ref={videoRef}
                    muted
                    autoPlay
                    playsInline
                    onCanPlay={() => setCameraReady(true)}
                    className="size-full object-contain"
                  />
                  {!cameraReady ? (
                    <p
                      role="status"
                      className="absolute inset-0 grid place-items-center text-sm text-white/80"
                    >
                      {t("capture.openingCamera")}
                    </p>
                  ) : (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-6">
                      <span className="absolute top-0 left-0 size-7 rounded-tl-lg border-t-2 border-l-2 border-white/85" />
                      <span className="absolute top-0 right-0 size-7 rounded-tr-lg border-t-2 border-r-2 border-white/85" />
                      <span className="absolute bottom-0 left-0 size-7 rounded-bl-lg border-b-2 border-l-2 border-white/85" />
                      <span className="absolute right-0 bottom-0 size-7 rounded-br-lg border-r-2 border-b-2 border-white/85" />
                    </div>
                  )}
                </>
              ) : (
                <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-5 text-center">
                  <Camera size={28} aria-hidden="true" />
                  {camError ? <p role="status">{t("capture.unavailable")}</p> : null}
                  <button
                    type="button"
                    disabled={preparing}
                    className="press min-h-11 rounded-full bg-[#faf4ea] px-5 font-semibold text-neutral-900 disabled:opacity-45"
                    onClick={handheld ? () => nativeRef.current?.click() : openCamera}
                  >
                    {handheld
                      ? t("capture.native")
                      : camError
                        ? t("capture.retryCamera")
                        : t("capture.openCamera")}
                  </button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 items-center justify-items-center">
              <button
                type="button"
                className="press flex min-h-11 flex-col items-center justify-center gap-1 px-3 text-xs"
                disabled={preparing}
                onClick={() => fileRef.current?.click()}
              >
                <Images size={23} aria-hidden="true" />
                {preparing ? t("capture.openingPhoto") : t("capture.gallery")}
              </button>
              <button
                type="button"
                aria-label={t("capture.take")}
                disabled={preparing || (!useNativeShutter && !cameraReady)}
                onClick={useNativeShutter ? () => nativeRef.current?.click() : shoot}
                className="press grid size-[4.5rem] place-items-center rounded-full border-2 border-white disabled:opacity-40"
              >
                <span aria-hidden="true" className="size-[3.65rem] rounded-full bg-[#faf4ea]" />
              </button>
              {showVideo && cameras.length > 1 ? (
                <button
                  type="button"
                  aria-label={t("capture.switch")}
                  disabled={!cameraReady || preparing}
                  onClick={switchCamera}
                  className="press grid size-12 place-items-center rounded-full"
                >
                  <SwitchCamera size={24} aria-hidden="true" />
                </button>
              ) : handheld && !showVideo ? (
                <button
                  type="button"
                  className="press min-h-11 px-2 text-xs underline underline-offset-4"
                  disabled={preparing}
                  onClick={openCamera}
                >
                  {t("capture.livePreview")}
                </button>
              ) : null}
            </div>
            {handheld && showVideo ? (
              <button
                type="button"
                className="press min-h-11 text-sm underline underline-offset-4"
                disabled={preparing}
                onClick={() => {
                  setMode("upload");
                  nativeRef.current?.click();
                }}
              >
                {t("capture.native")}
              </button>
            ) : null}
          </>
        )}
        {atLimit ? (
          <p role="status" className="text-center text-sm">
            {t("capture.limit")}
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
            {t("capture.sample")}
          </button>
        ) : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          void onFile(event.currentTarget.files?.[0], "gallery");
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={nativeRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(event) => {
          void onFile(event.currentTarget.files?.[0], "native");
          event.currentTarget.value = "";
        }}
      />
    </Screen>
  );
}
