import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

type SpeechSession = {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onnomatch: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function speechRecognition() {
  const browser = window as Window & {
    SpeechRecognition?: new () => SpeechSession;
    webkitSpeechRecognition?: new () => SpeechSession;
  };
  return window.isSecureContext
    ? (browser.SpeechRecognition ?? browser.webkitSpeechRecognition)
    : undefined;
}

export function MarketplaceVoice({ onSearch }: { onSearch: (query: string) => void }) {
  const [available, setAvailable] = useState(false);
  const [status, setStatus] = useState<"idle" | "listening" | "error">("idle");
  const active = useRef<SpeechSession | null>(null);
  const { language } = useShilp();
  const t = useT();

  useEffect(() => {
    setAvailable(Boolean(speechRecognition()));
    return () => {
      const current = active.current;
      active.current = null;
      current?.abort();
    };
  }, []);

  if (!available) return null;

  const toggle = () => {
    if (active.current) {
      active.current.stop();
      return;
    }

    const SpeechRecognition = speechRecognition();
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = `${language ?? "en"}-IN`;
    active.current = recognition;
    const reportError = () => {
      if (active.current !== recognition) return;
      active.current = null;
      setStatus("error");
    };

    recognition.onresult = (event) => {
      if (active.current !== recognition) return;
      const text = event.results[0]?.[0]?.transcript.trim();
      if (text) onSearch(text);
    };
    recognition.onerror = (event) => {
      if (event.error !== "aborted") reportError();
    };
    recognition.onnomatch = reportError;
    recognition.onend = () => {
      if (active.current !== recognition) return;
      active.current = null;
      setStatus("idle");
    };

    try {
      recognition.start();
      setStatus("listening");
    } catch {
      reportError();
    }
  };

  const recording = status === "listening";
  const label = t(recording ? "market.voiceStop" : "market.voiceSearch");
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        title={label}
        aria-pressed={recording}
        className={`press grid size-11 shrink-0 place-items-center rounded-full ${recording ? "bg-terracotta text-on-clay" : "bg-patina text-forest"}`}
      >
        {recording ? (
          <Square size={16} fill="currentColor" aria-hidden="true" />
        ) : (
          <Mic size={19} strokeWidth={1.8} aria-hidden="true" />
        )}
      </button>
      <span className="sr-only" role="status">
        {recording ? t("market.voiceListening") : ""}
      </span>
      {status === "error" ? (
        <p
          role="status"
          className="absolute inset-x-0 top-full z-10 mt-1 rounded-xl border border-terracotta/30 bg-ivory px-3 py-1.5 text-sm text-terracotta-deep"
        >
          {t("market.voiceError")}
        </p>
      ) : null}
    </>
  );
}
