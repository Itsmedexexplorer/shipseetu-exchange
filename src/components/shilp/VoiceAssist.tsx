import { Loader2, Mic, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Btn } from "@/components/shilp/ui";
import { useShilp, type LangCode } from "@/lib/shilp-store";
import { useVoiceNote } from "@/lib/use-voice-note";
import type { VoiceMode, VoiceRecording } from "@/lib/voice-assistance";

export const voiceButtonClass =
  "press inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-forest/25 bg-ivory px-3 text-sm font-semibold text-forest hover:bg-patina disabled:opacity-60";

const sampleCommands: Record<"en" | "hi", Record<VoiceMode | "message", VoiceRecording>> = {
  en: {
    listing: {
      text: "Set the price to 850 rupees per piece and set stock to 12.",
      fields: { price: "850", stock: "12" },
    },
    stock: { text: "Set the stock quantity to five.", fields: { stock: "5" } },
    offer: { text: "450 rupees per piece. I can make them by Friday.", fields: { price: "450" } },
    message: { text: "I can make twelve vases by Friday." },
  },
  hi: {
    listing: {
      text: "क़ीमत 850 रुपये प्रति पीस और स्टॉक 12 करें।",
      fields: { price: "850", stock: "12" },
    },
    stock: { text: "स्टॉक पाँच करें।", fields: { stock: "5" } },
    offer: { text: "450 रुपये प्रति पीस। मैं शुक्रवार तक बना सकता हूँ।", fields: { price: "450" } },
    message: { text: "मैं शुक्रवार तक बारह फूलदान बना सकता हूँ।" },
  },
};

const speechLabels = {
  en: [
    "rupees per piece",
    "Stock quantity",
    "Quantity unspecified",
    "Out of stock",
    "Current offer",
    "Suggested counter",
    "Requested quantity",
    "Needed by",
  ],
  hi: [
    "रुपये प्रति पीस",
    "स्टॉक में मात्रा",
    "मात्रा दर्ज नहीं है",
    "स्टॉक ख़त्म",
    "अभी की पेशकश",
    "सुझाई गई जवाबी पेशकश",
    "माँगी गई मात्रा",
    "इस तारीख़ तक चाहिए",
  ],
  kn: [
    "ಒಂದಕ್ಕೆ ರೂಪಾಯಿ",
    "ದಾಸ್ತಾನು ಪ್ರಮಾಣ",
    "ಪ್ರಮಾಣ ನಮೂದಿಸಿಲ್ಲ",
    "ದಾಸ್ತಾನು ಮುಗಿದಿದೆ",
    "ಈಗಿನ ಕೊಡುಗೆ",
    "ಸೂಚಿಸಿದ ಪ್ರತಿಕೊಡುಗೆ",
    "ಕೇಳಿದ ಪ್ರಮಾಣ",
    "ಬೇಕಾದ ದಿನಾಂಕ",
  ],
  ta: [
    "ஒன்றுக்கு ரூபாய்",
    "இருப்பு அளவு",
    "அளவு குறிப்பிடப்படவில்லை",
    "இருப்பு இல்லை",
    "தற்போதைய விலை",
    "பரிந்துரைக்கப்படும் மாற்று விலை",
    "கேட்ட அளவு",
    "தேவைப்படும் தேதி",
  ],
  te: [
    "ఒక్కదానికి రూపాయలు",
    "స్టాక్ పరిమాణం",
    "పరిమాణం నమోదు కాలేదు",
    "స్టాక్ లేదు",
    "ప్రస్తుత ప్రతిపాదన",
    "సూచించిన ప్రతిపాదన",
    "అడిగిన పరిమాణం",
    "కావాల్సిన తేదీ",
  ],
  mr: [
    "रुपये प्रति नग",
    "उपलब्ध नग",
    "संख्या नोंदवलेली नाही",
    "साठा संपला",
    "सध्याची ऑफर",
    "सुचवलेली प्रतिऑफर",
    "मागितलेली संख्या",
    "या तारखेपर्यंत हवे",
  ],
} as const;

export function voiceSummary(
  language: LangCode | null,
  values: {
    title?: string;
    price?: string;
    stock?: number | null;
    current?: string;
    counter?: string;
    quantity?: string;
    deadline?: string;
    notes?: string[];
  },
) {
  const [unit, stockLabel, untracked, soldOut, offer, counter, quantity, deadline] =
    speechLabels[language ?? "en"];
  const number = (value: string | number) =>
    new Intl.NumberFormat(`${language ?? "en"}-IN`, { useGrouping: false }).format(Number(value));
  return [
    values.title,
    values.price && `${number(values.price)} ${unit}`,
    values.stock === undefined
      ? ""
      : values.stock === null
        ? untracked
        : values.stock === 0
          ? soldOut
          : `${stockLabel}. ${number(values.stock)}`,
    values.current && `${offer}. ${number(values.current)} ${unit}`,
    values.counter && `${counter}. ${number(values.counter)} ${unit}`,
    values.quantity && `${quantity}. ${number(values.quantity)}`,
    values.deadline && `${deadline}. ${values.deadline}`,
    ...(values.notes ?? []),
  ]
    .filter(Boolean)
    .join(". ");
}

export function ReadAloud({
  text,
  label,
  locale: languageOverride,
}: {
  text: string;
  label: string;
  locale?: LangCode;
}) {
  const { language: appLanguage } = useShilp();
  const language = languageOverride ?? appLanguage;
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const hindi = appLanguage === "hi";

  useEffect(
    () => () => {
      if (active.current) {
        active.current.onend = null;
        active.current.onerror = null;
        active.current = null;
        window.speechSynthesis?.cancel();
      }
    },
    [],
  );

  const play = () => {
    setError(false);
    const speaker = window.speechSynthesis;
    if (!speaker || typeof SpeechSynthesisUtterance === "undefined") {
      setError(true);
      return;
    }
    if (active.current) {
      active.current = null;
      speaker.cancel();
      setPlaying(false);
      return;
    }
    const locale = `${language ?? "en"}-IN`;
    const voices = speaker.getVoices();
    const voice =
      voices.find((item) => item.lang.toLowerCase() === locale.toLowerCase()) ??
      voices.find((item) => item.lang.toLowerCase().split("-")[0] === (language ?? "en"));
    if (!voice && voices.length) {
      setError(true);
      return;
    }
    speaker.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    if (voice) utterance.voice = voice;
    const finish = () => {
      if (active.current !== utterance) return;
      active.current = null;
      setPlaying(false);
    };
    utterance.onend = finish;
    utterance.onerror = (event) => {
      if (active.current === utterance && !["canceled", "interrupted"].includes(event.error))
        setError(true);
      finish();
    };
    active.current = utterance;
    setPlaying(true);
    speaker.speak(utterance);
  };

  return (
    <div>
      <button type="button" onClick={play} disabled={!text.trim()} className={voiceButtonClass}>
        {playing ? (
          <Square size={16} aria-hidden="true" />
        ) : (
          <Volume2 size={17} aria-hidden="true" />
        )}
        {playing ? (hindi ? "सुनना बंद करें" : "Stop playback") : label}
      </button>
      {error ? (
        <p role="status" className="mt-1 text-sm text-forest">
          {hindi
            ? "इस डिवाइस पर इस भाषा की आवाज़ उपलब्ध नहीं है।"
            : "Read-aloud is unavailable for this language on this device."}
        </p>
      ) : null}
    </div>
  );
}

export function VoiceCapture({
  label,
  mode,
  onRecording,
  onPending,
}: {
  label: string;
  mode?: VoiceMode;
  onRecording: (recording: VoiceRecording) => void;
  onPending?: (pending: boolean) => void;
}) {
  const { language, guestPreview } = useShilp();
  const [transcript, setTranscript] = useState("");
  const hindi = language === "hi";
  const voice = useVoiceNote(language, setTranscript, { ...(mode ? { mode } : {}), onRecording });
  const pending = voice.starting || voice.recording || voice.busy;

  useEffect(() => {
    onPending?.(pending);
  }, [onPending, pending]);

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={voice.starting || voice.busy}
        onClick={() => {
          if (voice.recording) voice.stop();
          else {
            window.speechSynthesis?.cancel();
            setTranscript("");
            void voice.start();
          }
        }}
        className={`${voiceButtonClass} ${voice.recording ? "border-terracotta bg-terracotta/10 text-terracotta-deep" : ""}`}
      >
        {voice.starting || voice.busy ? (
          <Loader2 size={17} className="animate-spin" aria-hidden="true" />
        ) : voice.recording ? (
          <Square size={16} fill="currentColor" aria-hidden="true" />
        ) : (
          <Mic size={17} aria-hidden="true" />
        )}
        {voice.recording ? (hindi ? "रिकॉर्डिंग रोकें" : "Stop recording") : label}
      </button>
      {guestPreview ? (
        <button
          type="button"
          disabled={pending}
          className="ml-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 disabled:opacity-60"
          onClick={() => {
            const example = sampleCommands[hindi ? "hi" : "en"][mode ?? "message"];
            setTranscript(example.text);
            onRecording(example);
          }}
        >
          {hindi ? "उदाहरण वाक्य आज़माएँ" : "Try a sample phrase"}
        </button>
      ) : null}
      {pending ? (
        <p role="status" className="text-sm text-forest/80">
          {voice.recording
            ? hindi
              ? "रिकॉर्डिंग जारी है…"
              : "Recording…"
            : voice.starting
              ? hindi
                ? "माइक्रोफ़ोन खोल रहे हैं…"
                : "Opening microphone…"
              : hindi
                ? "आवाज़ लिख रहे हैं…"
                : "Transcribing…"}
        </p>
      ) : null}
      {transcript ? (
        <p role="status" className="rounded-xl bg-patina px-3 py-2 text-sm wrap-anywhere">
          <span className="font-semibold">{hindi ? "सुना गया" : "Heard"}</span>
          <span className="block">{transcript}</span>
        </p>
      ) : null}
      {voice.audioUrl ? (
        <audio
          controls
          src={voice.audioUrl}
          aria-label={hindi ? "अपनी रिकॉर्डिंग" : "Your recording"}
          className="h-10 w-full"
        />
      ) : null}
      {voice.error ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm font-semibold text-terracotta-deep">
            {voice.error}
          </p>
          {voice.canRetry && !pending ? (
            <button type="button" className={voiceButtonClass} onClick={() => void voice.retry()}>
              {hindi ? "फिर से लिखें" : "Retry transcription"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export const voiceDialogClass =
  "max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border-forest/20 bg-ivory p-5 text-forest";

export function VoiceConfirmation({
  open,
  onClose,
  title,
  description,
  speech,
  action,
  onConfirm,
  busy,
  error,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  speech: string;
  action: string;
  onConfirm: () => void;
  busy: boolean;
  error?: string;
  children: ReactNode;
}) {
  const { language } = useShilp();
  const hindi = language === "hi";
  const previousFocus = useRef<HTMLElement | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
    >
      <DialogContent
        className={voiceDialogClass}
        onOpenAutoFocus={() => {
          previousFocus.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          if (!previousFocus.current?.isConnected) return;
          event.preventDefault();
          previousFocus.current.focus();
        }}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="text-forest/80">{description}</DialogDescription>
        {children}
        <ReadAloud text={speech} label={hindi ? "सुनें" : "Read confirmation aloud"} />
        {error ? (
          <p role="alert" className="text-sm font-semibold text-terracotta-deep">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Btn type="button" variant="outline" onClick={onClose} disabled={busy}>
            {hindi ? "वापस" : "Go back"}
          </Btn>
          <Btn type="button" variant="forest" onClick={onConfirm} disabled={busy} aria-busy={busy}>
            {busy ? (hindi ? "सहेज रहे हैं…" : "Saving…") : action}
          </Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}
