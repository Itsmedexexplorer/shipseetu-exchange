import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { useShilp } from "@/lib/shilp-store";
import { transcribeAudio } from "@/lib/ai.functions";
import type { VoiceMode, VoiceRecording } from "@/lib/voice-assistance";

const blobToBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read failed"));
    r.readAsDataURL(blob);
  });

/** Keep the recording on the device until the user stops and requests a transcript. */
export function useVoiceNote(
  language: string | null | undefined,
  onResult: (text: string) => void,
  options?: { mode?: VoiceMode; onRecording?: (recording: VoiceRecording) => void },
) {
  const transcribe = useServerFn(transcribeAudio);
  const { guestPreview } = useShilp();
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const lastRecording = useRef<Blob | null>(null);
  const recordingUrl = useRef<string | null>(null);
  const timeout = useRef<number | undefined>(undefined);
  const mounted = useRef(false);
  const inProgress = useRef(false);
  const result = useRef(onResult);
  result.current = onResult;
  const onRecording = useRef(options?.onRecording);
  onRecording.current = options?.onRecording;
  const mode = options?.mode;
  const hindi = language === "hi";

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(timeout.current);
      const current = recorder.current;
      if (current) {
        current.onstop = null;
        if (current.state !== "inactive") current.stop();
        current.stream.getTracks().forEach((track) => track.stop());
      }
      if (recordingUrl.current) URL.revokeObjectURL(recordingUrl.current);
    };
  }, []);

  const stop = useCallback(() => {
    const current = recorder.current;
    if (current && current.state !== "inactive") current.stop();
  }, []);

  const retry = useCallback(async () => {
    const blob = lastRecording.current;
    if (!blob || guestPreview || inProgress.current) return;
    inProgress.current = true;
    setBusy(true);
    setError(null);
    try {
      const audio = await blobToBase64(blob);
      if (!mounted.current) return;
      const recording = await transcribe({
        data: { audio, mime: blob.type, language: language ?? "auto", ...(mode ? { mode } : {}) },
      });
      if (!mounted.current) return;
      if (recording.text) {
        result.current(recording.text);
        onRecording.current?.(recording);
      } else
        setError(
          hindi
            ? "शब्द सुनाई नहीं दिए। फिर कोशिश करें।"
            : "We couldn’t hear any words. Record again or type instead.",
        );
    } catch (err) {
      if (mounted.current) {
        const reason = err instanceof Error ? err.message : "";
        setError(
          hindi
            ? "आवाज़ लिखी नहीं जा सकी। फिर कोशिश करें या लिखें।"
            : reason && (reason.includes("limit") || reason.includes("configured"))
              ? reason
              : "Couldn’t transcribe your recording. Retry or type instead.",
        );
      }
    } finally {
      inProgress.current = false;
      if (mounted.current) setBusy(false);
    }
  }, [guestPreview, hindi, language, mode, transcribe]);

  const start = useCallback(async () => {
    if (inProgress.current) return;
    inProgress.current = true;
    setStarting(true);
    setError(null);
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error("Microphone unavailable.");
      }
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const current = new MediaRecorder(stream, {
        ...(mime ? { mimeType: mime } : {}),
        audioBitsPerSecond: 64_000,
      });
      const chunks: Blob[] = [];
      recorder.current = current;
      current.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      current.onstop = () => {
        window.clearTimeout(timeout.current);
        current.stream.getTracks().forEach((track) => track.stop());
        recorder.current = null;
        if (!mounted.current) return;
        setRecording(false);
        inProgress.current = false;
        const blob = new Blob(chunks, {
          type: current.mimeType || chunks[0]?.type || "audio/webm",
        });
        if (blob.size < 2048) {
          setError(
            hindi
              ? "रिकॉर्डिंग छोटी थी। फिर कोशिश करें।"
              : "That recording was too short. Please try again.",
          );
          return;
        }
        lastRecording.current = blob;
        if (recordingUrl.current) URL.revokeObjectURL(recordingUrl.current);
        recordingUrl.current = URL.createObjectURL(blob);
        setAudioUrl(recordingUrl.current);
        if (guestPreview) {
          setError(
            hindi
              ? "आवाज़ लिखने के लिए साइन इन करें। अभी आप लिख सकते हैं या उदाहरण इस्तेमाल कर सकते हैं।"
              : "Sign in to transcribe. You can play your recording, type, or use a sample.",
          );
          return;
        }
        void retry();
      };
      current.start();
      setRecording(true);
      timeout.current = window.setTimeout(stop, 60_000);
    } catch {
      inProgress.current = false;
      stream?.getTracks().forEach((track) => track.stop());
      if (mounted.current)
        setError(
          hindi
            ? "माइक्रोफ़ोन उपलब्ध नहीं है। आप लिख सकते हैं।"
            : "Microphone access is unavailable. You can type instead.",
        );
    } finally {
      if (mounted.current) setStarting(false);
    }
  }, [guestPreview, hindi, retry, stop]);

  return {
    recording,
    starting,
    busy,
    audioUrl,
    error,
    canRetry: Boolean(audioUrl) && !guestPreview,
    start,
    stop,
    retry,
  };
}
