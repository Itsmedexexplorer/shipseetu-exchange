import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { sendLiveSpeech, startLiveSpeech } from "./live-speech.functions";
import type { LangCode } from "./shilp-store";

type BrowserRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type Phase = "idle" | "connecting" | "listening" | "finishing";
type Run = { stop: () => void; cancel: () => void };

export function useLiveSpeech(
  language: LangCode,
  configured: boolean,
  onResult: (text: string) => void,
) {
  const open = useServerFn(startLiveSpeech);
  const send = useServerFn(sendLiveSpeech);
  const run = useRef<Run | null>(null);
  const mounted = useRef(false);
  const result = useRef(onResult);
  result.current = onResult;
  const [phase, setPhase] = useState<Phase>("idle");
  const [provider, setProvider] = useState<"BHASHINI" | "Browser speech">("Browser speech");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const forceBrowser = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      run.current?.cancel();
      run.current = null;
    };
  }, []);

  function complete(transcript: string, failure = "") {
    run.current = null;
    if (!mounted.current) return;
    if (transcript.trim()) result.current(transcript.trim());
    if (failure) setError(failure);
    else if (!transcript.trim()) setError("No words were captured. Try again or type instead.");
    setPhase("idle");
  }

  function startBrowser() {
    const browser = window as Window & {
      SpeechRecognition?: new () => BrowserRecognition;
      webkitSpeechRecognition?: new () => BrowserRecognition;
    };
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognition) {
      complete(
        "",
        "Live dictation is unavailable in this browser. You can still record audio or type.",
      );
      return;
    }
    const speech = new Recognition();
    let transcript = "";
    let failure = "";
    let timer: ReturnType<typeof setTimeout>;
    setProvider("Browser speech");
    speech.lang = `${language}-IN`;
    speech.continuous = true;
    speech.interimResults = true;
    speech.onstart = () => {
      setPhase("listening");
      timer = setTimeout(() => speech.stop(), 60_000);
    };
    speech.onresult = ({ results }) => {
      transcript = Array.from(results)
        .map((item) => item[0].transcript)
        .join(" ")
        .trim()
        .slice(0, 2000);
      setText(transcript);
    };
    speech.onerror = ({ error: code }) => {
      const messages: Record<string, string> = {
        "not-allowed": "Allow microphone access in this browser, then try again.",
        "audio-capture": "The browser couldn’t access a microphone. Check your input device.",
        "no-speech": "No speech was detected. Check your microphone and try again.",
        "language-not-supported": "Browser dictation doesn’t support this spoken language here.",
        "service-not-allowed": "This browser has blocked its dictation service.",
        network: "The browser couldn’t reach its dictation service. Check your connection.",
      };
      failure = messages[code] ?? "Browser speech stopped. Try again or type instead.";
    };
    speech.onend = () => {
      clearTimeout(timer);
      complete(transcript, failure);
    };
    run.current = {
      stop: () => {
        setPhase("finishing");
        speech.stop();
      },
      cancel: () => {
        clearTimeout(timer);
        speech.onend = null;
        speech.abort();
      },
    };
    try {
      speech.start();
    } catch {
      complete("", "The microphone could not start.");
    }
  }

  async function start() {
    if (run.current || phase !== "idle") return;
    setText("");
    setError("");
    setPhase("connecting");
    if (
      !configured ||
      forceBrowser.current ||
      !navigator.mediaDevices?.getUserMedia ||
      !("AudioWorkletNode" in window)
    ) {
      startBrowser();
      return;
    }
    let cancelled = false;
    run.current = {
      stop: () => {},
      cancel: () => {
        cancelled = true;
      },
    };
    let id: string | null = null;
    let stream: MediaStream | undefined;
    let audio: AudioContext | undefined;
    try {
      id = await open({ data: { language } });
      if (cancelled) {
        if (id) await send({ data: { id, audio: "", finish: true } });
        return;
      }
      if (!id) {
        startBrowser();
        return;
      }
      const sessionId = id;
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      audio = new AudioContext();
      await audio.audioWorklet.addModule("/voice-pcm.js");
      await audio.resume();
      if (cancelled) throw new Error("Cancelled");
      const source = audio.createMediaStreamSource(stream);
      const worklet = new AudioWorkletNode(audio, "voice-pcm");
      const mute = audio.createGain();
      mute.gain.value = 0;
      source.connect(worklet).connect(mute).connect(audio.destination);
      setProvider("BHASHINI");
      setPhase("listening");
      let pending = 0;
      let queued = Promise.resolve();
      let transcript = "";
      let closed = false;
      const dispose = () => {
        clearTimeout(timer);
        worklet.port.onmessage = null;
        stream?.getTracks().forEach((track) => track.stop());
        void audio?.close();
      };
      const close = (failure = "") => {
        if (closed) return;
        closed = true;
        dispose();
        void queued
          .catch(() => {})
          .then(async () => {
            try {
              const final = await send({ data: { id: sessionId, audio: "", finish: true } });
              transcript = final.text || transcript;
            } catch {
              failure ||= "BHASHINI disconnected. Try browser speech or type instead.";
            }
            if (failure) forceBrowser.current = true;
            if (!cancelled) complete(transcript, failure);
          });
      };
      const stop = () => {
        setPhase("finishing");
        worklet.port.postMessage(true);
      };
      const timer = setTimeout(stop, 60_000);
      worklet.port.onmessage = ({ data }: MessageEvent<Int16Array | null>) => {
        if (!data) {
          close();
          return;
        }
        if (++pending > 8) {
          close("The network fell behind. Try browser speech or type instead.");
          return;
        }
        const payload = btoa(String.fromCharCode(...new Uint8Array(data.buffer)));
        queued = queued
          .then(async () => {
            const response = await send({ data: { id: sessionId, audio: payload, finish: false } });
            if (cancelled) return;
            transcript = response.text || transcript;
            setText(transcript);
            if (!response.available) throw new Error("Stream unavailable");
          })
          .catch(() => close("BHASHINI disconnected. Try browser speech or type instead."))
          .finally(() => {
            pending--;
          });
      };
      run.current = {
        stop,
        cancel: () => {
          cancelled = true;
          close();
        },
      };
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (audio) void audio.close();
      if (id) void send({ data: { id, audio: "", finish: true } }).catch(() => {});
      if (!cancelled) startBrowser();
    }
  }

  return {
    start,
    stop: () => run.current?.stop(),
    phase,
    provider,
    text,
    error,
  };
}
