import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AudioLines, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { LANGUAGES, useShilp, type LangCode } from "@/lib/shilp-store";
import { useLiveSpeech } from "@/lib/use-live-speech";
import { useVoiceNote } from "@/lib/use-voice-note";

export function LiveDictation({
  onText,
  onActive,
  onInterim,
  preferLive = false,
  preferredLanguage,
  disabled = false,
}: {
  onText: (text: string, language: LangCode | null) => void;
  onActive?: (active: boolean) => void;
  onInterim?: (text: string) => void;
  preferLive?: boolean;
  preferredLanguage?: LangCode | undefined;
  disabled?: boolean;
}) {
  const { language, signedIn, guestPreview } = useShilp();
  const canDetect = signedIn && !guestPreview;
  const [selected, setSelected] = useState<LangCode | "auto" | null>(null);
  const [detected, setDetected] = useState<LangCode | null | undefined>(undefined);
  const defaultLanguage = preferredLanguage ?? language ?? "en";
  const spoken: LangCode | "auto" = canDetect
    ? (selected ?? (preferLive ? defaultLanguage : "auto"))
    : ((selected === "auto" ? null : selected) ?? defaultLanguage);
  const auto = spoken === "auto";
  const liveLanguage = auto ? defaultLanguage : spoken;
  const speech = useLiveSpeech(
    liveLanguage,
    canDetect,
    (text) => onText(text, liveLanguage),
    preferLive,
  );
  const note = useVoiceNote(language, (text, { detectedLanguage }) => {
    setDetected(detectedLanguage ?? null);
    if (preferLive && detectedLanguage) setSelected(detectedLanguage);
    onText(text, detectedLanguage ?? null);
  });
  const phase = auto
    ? note.starting
      ? "connecting"
      : note.recording
        ? "listening"
        : note.busy
          ? "finishing"
          : "idle"
    : speech.phase;
  const listening = phase === "listening";
  const active = phase !== "idle";
  const failure = auto ? note.error : speech.error;
  const detectedName = LANGUAGES.find(({ code }) => code === detected)?.native;
  const hi = language === "hi";
  useEffect(() => {
    onActive?.(active);
  }, [active, onActive]);
  useEffect(() => {
    if (!auto && listening && speech.text) onInterim?.(speech.text);
  }, [auto, listening, onInterim, speech.text]);
  return (
    <section
      aria-label={hi ? "आवाज़ से लिखें" : "Live dictation"}
      className="space-y-3 rounded-2xl border border-forest/15 bg-patina/65 p-4 text-forest"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 text-sm font-semibold">
          {hi ? "बोलने की भाषा" : "Spoken language"}
          <Select
            value={spoken}
            disabled={active || disabled}
            onValueChange={(value) => {
              setSelected(value as LangCode | "auto");
              setDetected(undefined);
            }}
          >
            <SelectTrigger
              className="mt-1 text-base"
              aria-label={hi ? "बोलने की भाषा" : "Spoken language"}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {canDetect ? (
                <SelectItem value="auto">
                  {hi ? "रिकॉर्ड करने के बाद भाषा पहचानें" : "Detect language after recording"}
                </SelectItem>
              ) : null}
              {LANGUAGES.map(({ code, native }) => (
                <SelectItem key={code} lang={code} value={code}>
                  {native}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <button
          type="button"
          disabled={disabled || (active && !listening)}
          onClick={() => {
            const input = auto ? note : speech;
            if (listening) input.stop();
            else {
              setDetected(undefined);
              void input.start();
            }
          }}
          className={`press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 font-bold text-ivory disabled:opacity-65 ${listening ? "bg-terracotta-deep" : "bg-forest"}`}
        >
          {listening ? (
            <Square size={17} aria-hidden="true" />
          ) : (
            <AudioLines size={18} aria-hidden="true" />
          )}
          {listening ? (hi ? "रोकें" : "Stop dictation") : hi ? "बोलें" : "Start dictation"}
        </button>
      </div>
      <p role="status" className="text-sm font-semibold">
        {phase === "connecting"
          ? hi
            ? "माइक खोल रहे हैं…"
            : "Opening microphone…"
          : listening
            ? auto
              ? hi
                ? "रिकॉर्डिंग जारी है"
                : "Recording… Stop to detect the language."
              : `${hi ? "सुन रहे हैं" : "Listening"} · ${speech.provider}`
            : phase === "finishing"
              ? hi
                ? "लिख रहे हैं…"
                : auto
                  ? "Detecting language and transcribing…"
                  : "Finishing transcription…"
              : detected !== undefined
                ? detectedName
                  ? `${hi ? "पहचानी गई भाषा" : "Detected language"} · ${detectedName}`
                  : hi
                    ? "भाषा की पहचान नहीं हो सकी।"
                    : "Couldn’t identify a supported language."
                : hi
                  ? "माइक बंद है"
                  : "Microphone off"}
      </p>
      {auto && !active && detected === undefined && !failure ? (
        <p className="text-sm">
          {hi
            ? "लाइव लिखने के लिए भाषा चुनें।"
            : "Auto detects the language after you stop. Choose a language for live text."}
        </p>
      ) : null}
      {!onInterim && !auto && active && speech.text ? (
        <p lang={liveLanguage} className="min-h-12 rounded-xl bg-surface px-3 py-2 wrap-anywhere">
          {speech.text}
        </p>
      ) : null}
      {failure ? (
        <p role="alert" className="text-sm text-terracotta-deep">
          {failure}
        </p>
      ) : null}
      {!auto && failure && canDetect && !active ? (
        <button
          type="button"
          disabled={disabled}
          className="press min-h-11 text-sm font-semibold underline underline-offset-4"
          onClick={() => {
            setSelected("auto");
            setDetected(undefined);
            void note.start();
          }}
        >
          {hi ? "रिकॉर्ड करके लिखें" : "Record and transcribe"}
        </button>
      ) : null}
      {auto && failure && note.canRetry && !active ? (
        <button
          type="button"
          disabled={disabled}
          className="min-h-11 text-sm font-semibold underline"
          onClick={() => void note.retry()}
        >
          {hi ? "फिर से लिखें" : "Retry transcription"}
        </button>
      ) : null}
    </section>
  );
}
