import { AudioLines, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { LANGUAGES, useShilp, type LangCode } from "@/lib/shilp-store";
import { useLiveSpeech } from "@/lib/use-live-speech";

export function LiveDictation({
  onText,
  onActive,
  disabled = false,
}: {
  onText: (text: string, language: LangCode) => void;
  onActive?: (active: boolean) => void;
  disabled?: boolean;
}) {
  const { language, signedIn, guestPreview } = useShilp();
  const [selected, setSelected] = useState<LangCode | null>(null);
  const spoken = selected ?? language ?? "en";
  const speech = useLiveSpeech(spoken, signedIn && !guestPreview, (text) => onText(text, spoken));
  const active = speech.phase !== "idle";
  const listening = speech.phase === "listening";
  const hi = language === "hi";
  useEffect(() => {
    onActive?.(active);
  }, [active, onActive]);
  return (
    <section
      aria-label={hi ? "आवाज़ से लिखें" : "Live dictation"}
      className="space-y-3 rounded-2xl border border-forest/15 bg-patina/65 p-4 text-forest"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="min-w-0 flex-1 text-sm font-semibold">
          {hi ? "बोलने की भाषा" : "Spoken language"}
          <select
            className="mt-1 block min-h-11 w-full rounded-xl border border-forest/25 bg-surface px-2 text-base"
            value={spoken}
            disabled={active || disabled}
            onChange={(event) => setSelected(event.target.value as LangCode)}
          >
            {LANGUAGES.map(({ code, native }) => (
              <option key={code} lang={code} value={code}>
                {native}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={disabled || (active && !listening)}
          onClick={() => (listening ? speech.stop() : void speech.start())}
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
        {speech.phase === "connecting"
          ? hi
            ? "माइक खोल रहे हैं…"
            : "Opening microphone…"
          : listening
            ? `${hi ? "सुन रहे हैं" : "Listening"} · ${speech.provider}`
            : speech.phase === "finishing"
              ? hi
                ? "लिख रहे हैं…"
                : "Finishing transcription…"
              : hi
                ? "माइक बंद है"
                : "Microphone off"}
      </p>
      {active && speech.text ? (
        <p lang={spoken} className="min-h-12 rounded-xl bg-surface px-3 py-2 wrap-anywhere">
          {speech.text}
        </p>
      ) : null}
      {speech.error ? (
        <p role="alert" className="text-sm text-terracotta-deep">
          {speech.error}
        </p>
      ) : null}
    </section>
  );
}
