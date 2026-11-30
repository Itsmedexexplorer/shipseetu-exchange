import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { prepareArtisanText } from "@/lib/artisan-ai.functions";
import { LANGUAGES, useShilp, type LangCode } from "@/lib/shilp-store";
import { AreaField, Btn } from "./ui";
import { LiveDictation } from "./LiveDictation";
import { ReadAloud } from "./VoiceAssist";

export function ArtisanStory() {
  const { profile, language, guestPreview, setProfile } = useShilp();
  const draftStory = useServerFn(prepareArtisanText);
  const [source, setSource] = useState("");
  const [target, setTarget] = useState<LangCode | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");
  const outputLanguage = target ?? language ?? "en";
  const text = draft ?? profile.story ?? "";
  return (
    <details className="mt-5 rounded-2xl border border-forest/18 bg-surface p-4">
      <summary className="min-h-11 cursor-pointer py-2 font-bold">Artisan story</summary>
      <div className="space-y-3">
        <LiveDictation onActive={setActive} disabled={busy} onText={setSource} />
        <AreaField
          label="Tell us about your craft"
          rows={3}
          maxLength={2000}
          value={source}
          onChange={setSource}
        />
        {!guestPreview ? (
          <div className="space-y-2">
            <div className="block text-sm font-semibold">
              Story language
              <Select
                value={outputLanguage}
                disabled={busy}
                onValueChange={(value) => setTarget(value as LangCode)}
              >
                <SelectTrigger className="mt-1" aria-label="Story language">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map(({ code, native }) => (
                    <SelectItem key={code} lang={code} value={code}>
                      {native}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Btn
              type="button"
              variant="outline"
              disabled={active || busy || !source.trim()}
              onClick={async () => {
                setBusy(true);
                setMessage("");
                try {
                  setDraft(
                    await draftStory({
                      data: { text: source.trim(), language: outputLanguage, mode: "story" },
                    }),
                  );
                } catch {
                  setMessage("Couldn’t prepare this story. Your words are still here.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Writing…" : "Draft my story"}
            </Btn>
          </div>
        ) : (
          <button
            type="button"
            disabled={!source.trim() || active}
            className="min-h-11 font-semibold underline"
            onClick={() => setDraft(source.slice(0, 800))}
          >
            Use my words
          </button>
        )}
        <AreaField
          label="Review the profile story"
          rows={4}
          maxLength={800}
          value={text}
          onChange={setDraft}
        />
        <ReadAloud text={text} label="Read story aloud" />
        <p className="text-sm text-forest/75">
          Your approved story appears on craft passports for listings you publish from this profile.
        </p>
        <Btn
          type="button"
          variant="forest"
          disabled={draft === null || busy}
          onClick={() => {
            setProfile({ story: text.trim() });
            setDraft(null);
            setMessage("Profile story saved.");
          }}
        >
          Save profile story
        </Btn>
        {message ? (
          <p role="status" className="text-sm">
            {message}
          </p>
        ) : null}
      </div>
    </details>
  );
}
