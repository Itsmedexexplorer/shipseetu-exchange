import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AudioLines, Camera, Keyboard, Loader2, Square } from "lucide-react";
import { useState } from "react";
import { AreaField, Btn, Screen, Title, TopBar } from "@/components/shilp/ui";
import { LiveDictation } from "@/components/shilp/LiveDictation";
import { useVoiceNote } from "@/lib/use-voice-note";
import { DEMO_TRANSCRIPT } from "@/lib/ai-demo";
import { useShilp } from "@/lib/shilp-store";
import { LIMITS } from "@/lib/validate";

export const Route = createFileRoute("/_authenticated/voice")({
  head: () => ({
    meta: [
      { title: "Describe your product by voice — ShilpSetu" },
      {
        name: "description",
        content: "Just speak naturally in your language. No typing required.",
      },
      { property: "og:title", content: "Describe your product" },
      { property: "og:description", content: "Speak naturally. We'll do the rest." },
    ],
  }),
  component: VoiceScreen,
});

function VoiceScreen() {
  const { draft, patchDraft, language, guestPreview, ready } = useShilp();
  const navigate = useNavigate();
  const [editedText, setText] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [dictating, setDictating] = useState(false);
  const text = editedText ?? draft.transcript;
  const voice = useVoiceNote(language, (result) => {
    setText(result);
    patchDraft({ transcript: result });
    setShowEditor(true);
  });
  const { recording, busy, starting, error, audioUrl, start, stop, retry } = voice;
  const hindi = language === "hi";
  const transcript = text.trim();
  const canContinue = ready && !busy && !recording && !starting && !dictating;
  const manualLabel = hindi ? "लिस्टिंग खुद लिखें" : "Write listing manually";
  const nextLabel = draft.photo
    ? transcript
      ? hindi
        ? "ड्राफ़्ट बनाएँ"
        : "Create draft"
      : manualLabel
    : hindi
      ? "फ़ोटो जोड़ें"
      : "Add a photo";
  const label = recording
    ? hindi
      ? "रिकॉर्डिंग रोकें"
      : "Stop recording"
    : hindi
      ? "रिकॉर्ड करें"
      : "Record your story";

  const continueManually = () => {
    patchDraft({
      transcript,
      description: draft.description || transcript.slice(0, LIMITS.description),
    });
    void navigate({ to: "/edit" });
  };

  const next = () => {
    if (draft.photo && !transcript) return continueManually();
    patchDraft({ transcript });
    void navigate({ to: draft.photo ? "/processing" : "/capture" });
  };

  return (
    <Screen>
      <TopBar title={hindi ? "नई लिस्टिंग" : "New listing"} />
      <Title sub={hindi ? "क्या बनाया, किससे और कैसे?" : "What did you make, and how?"}>
        {hindi ? "अपनी कहानी सुनाएँ" : "Tell your craft story"}
      </Title>

      <div className="mx-5">
        <LiveDictation
          disabled={busy || recording || starting}
          onActive={setDictating}
          onText={(result, spokenLanguage) => {
            setText(result);
            patchDraft({ transcript: result, spokenLanguage });
            setShowEditor(true);
          }}
        />
      </div>
      <details className="mx-5 mt-3 rounded-xl border border-forest/15 px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
          {hindi ? "रिकॉर्ड करें या लिखें" : "Record a voice note or type"}
        </summary>
        <div className="flex flex-col items-center pb-4">
          <button
            type="button"
            onClick={recording ? stop : start}
            disabled={busy || starting || dictating}
            aria-label={label}
            aria-pressed={recording}
            className="press grid size-16 place-items-center rounded-full bg-forest text-ivory outline-offset-4 aria-pressed:bg-terracotta-deep disabled:bg-forest-soft"
          >
            {busy || starting ? (
              <Loader2 size={33} className="animate-spin" aria-hidden="true" />
            ) : recording ? (
              <Square size={30} fill="currentColor" aria-hidden="true" />
            ) : (
              <AudioLines size={39} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
          <p className="mt-3 text-lg font-bold" aria-live="polite">
            {starting
              ? hindi
                ? "माइक्रोफ़ोन खुल रहा है…"
                : "Opening your microphone…"
              : busy
                ? hindi
                  ? "आपकी बात लिख रहे हैं…"
                  : "Writing down your words…"
                : recording
                  ? hindi
                    ? "रिकॉर्डिंग जारी है"
                    : "Recording… Tap to stop"
                  : label}
          </p>
          {!showEditor && !text && !recording && !busy && !starting ? (
            <button
              type="button"
              className="press mt-2 inline-flex min-h-11 items-center gap-2 underline underline-offset-4"
              onClick={() => setShowEditor(true)}
            >
              <Keyboard size={18} aria-hidden="true" />{" "}
              {hindi ? "बोलकर या टाइप करके लिखें" : "Dictate or type"}
            </button>
          ) : null}
        </div>
      </details>

      <div className="mx-auto mt-4 w-full max-w-lg space-y-3 px-5">
        {error ? (
          <p
            role="status"
            className="rounded-xl bg-terracotta/10 px-3 py-2 text-sm text-terracotta-deep"
          >
            {error}
          </p>
        ) : null}
        {audioUrl ? <audio className="w-full" controls src={audioUrl} /> : null}
        {error && audioUrl && !guestPreview && !recording && !busy && !starting ? (
          <button
            type="button"
            className="press min-h-11 font-bold underline underline-offset-4"
            onClick={() => void retry()}
          >
            {hindi ? "फिर से लिखें" : "Retry transcription"}
          </button>
        ) : null}
        {showEditor || text || error ? (
          <div>
            <AreaField
              label={hindi ? "अपनी बात जाँचें" : "Your words"}
              value={text}
              onChange={setText}
              rows={4}
              maxLength={2000}
            />
            {!text ? (
              <p className="mt-1 text-sm text-forest/75">
                {hindi
                  ? "कीबोर्ड के माइक से बोलें या अपनी कहानी पेस्ट करें।"
                  : "Use your keyboard mic or paste your story."}
              </p>
            ) : null}
          </div>
        ) : null}
        {guestPreview && !text && !busy && !recording && !starting ? (
          <button
            type="button"
            className="press min-h-11 font-bold text-forest underline underline-offset-4"
            onClick={() => {
              setText(DEMO_TRANSCRIPT);
              setShowEditor(true);
            }}
          >
            {hindi ? "उदाहरण इस्तेमाल करें" : "Use a sample story"}
          </button>
        ) : null}
      </div>

      <div className="mx-auto mt-auto w-full max-w-lg space-y-2 px-6 pt-6 pb-8">
        <Btn
          variant="forest"
          className="disabled:opacity-55"
          disabled={!canContinue}
          onClick={next}
          icon={draft.photo ? undefined : <Camera size={20} aria-hidden="true" />}
        >
          {nextLabel}
        </Btn>
        {draft.photo && transcript ? (
          <Btn variant="outline" disabled={!canContinue} onClick={continueManually}>
            {manualLabel}
          </Btn>
        ) : null}
      </div>
    </Screen>
  );
}
