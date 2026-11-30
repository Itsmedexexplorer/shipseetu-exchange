import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AudioLines, Camera, Keyboard, Loader2, Square } from "lucide-react";
import { useCallback, useState } from "react";
import { AreaField, Btn, Screen, Title, TopBar } from "@/components/shilp/ui";
import { LiveDictation } from "@/components/shilp/LiveDictation";
import { useVoiceNote } from "@/lib/use-voice-note";
import { DEMO_TRANSCRIPT } from "@/lib/ai-demo";
import { useShilp } from "@/lib/shilp-store";
import { LIMITS } from "@/lib/validate";
import { useT } from "@/lib/i18n";
import { haptic } from "@/lib/haptics";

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
  const [interim, setInterim] = useState<string | null>(null);
  const onDictationActive = useCallback((active: boolean) => {
    setDictating(active);
    if (!active) setInterim(null);
  }, []);
  const text = editedText ?? draft.transcript;
  const voice = useVoiceNote(language, (result, { detectedLanguage }) => {
    setText(result);
    patchDraft({ transcript: result, spokenLanguage: detectedLanguage ?? undefined });
    setShowEditor(true);
  });
  const { recording, busy, starting, error, audioUrl, start, stop, retry } = voice;
  const t = useT();
  const transcript = text.trim();
  const canContinue = ready && !busy && !recording && !starting && !dictating;
  const manualLabel = t("voiceFlow.manual");
  const nextLabel = draft.photo
    ? transcript
      ? t("voiceFlow.create")
      : manualLabel
    : t("voiceFlow.addPhoto");
  const label = recording ? t("voiceFlow.stop") : t("voiceFlow.record");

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
      <TopBar title={t("voiceFlow.new")} />
      <Title sub={t("voiceFlow.question")}>{t("voiceFlow.title")}</Title>

      <div className="mx-5">
        <LiveDictation
          disabled={busy || recording || starting}
          preferLive
          preferredLanguage={draft.spokenLanguage}
          onActive={onDictationActive}
          onInterim={setInterim}
          onText={(result, spokenLanguage) => {
            setText(result);
            patchDraft({ transcript: result, spokenLanguage: spokenLanguage ?? undefined });
            setShowEditor(true);
          }}
        />
      </div>
      <details className="mx-5 mt-3 rounded-xl border border-forest/15 px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
          {t("voiceFlow.type")}
        </summary>
        <div className="flex flex-col items-center pb-4">
          <button
            type="button"
            onClick={() => {
              haptic();
              if (recording) stop();
              else void start();
            }}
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
              ? t("voiceFlow.opening")
              : busy
                ? t("voiceFlow.transcribing")
                : recording
                  ? t("voiceFlow.recording")
                  : label}
          </p>
          {!showEditor && !text && !recording && !busy && !starting ? (
            <button
              type="button"
              className="press mt-2 inline-flex min-h-11 items-center gap-2 underline underline-offset-4"
              onClick={() => setShowEditor(true)}
            >
              <Keyboard size={18} aria-hidden="true" /> {t("voiceFlow.type")}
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
            {t("voiceFlow.retry")}
          </button>
        ) : null}
        {dictating || showEditor || text || error ? (
          <div>
            <AreaField
              label={t("voiceFlow.words")}
              value={interim ?? text}
              onChange={setText}
              rows={4}
              maxLength={2000}
              readOnly={dictating}
            />
            {!text && !dictating ? (
              <p className="mt-1 text-sm text-forest/75">{t("voiceFlow.keyboard")}</p>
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
            {t("voiceFlow.sample")}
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
