import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { prepareArtisanText } from "@/lib/artisan-ai.functions";
import { useShilp } from "@/lib/shilp-store";
import { ReadAloud } from "./VoiceAssist";

export function MessageTranslation({ text }: { text: string }) {
  const { language, guestPreview } = useShilp();
  const target = language ?? "en";
  const translate = useServerFn(prepareArtisanText);
  const [answer, setAnswer] = useState<{ target: string; source: string; value: string }>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = answer?.target === target && answer.source === text ? answer.value : "";
  return (
    <div className="space-y-1">
      <p className="text-sm wrap-anywhere whitespace-pre-wrap">{text}</p>
      {!guestPreview ? (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setFailed(false);
            try {
              setAnswer({
                source: text,
                target,
                value: await translate({
                  data: { text: text.slice(0, 2000), language: target, mode: "translate" },
                }),
              });
            } catch {
              setFailed(true);
            } finally {
              setBusy(false);
            }
          }}
          className="press min-h-11 text-sm font-semibold underline underline-offset-4"
        >
          {busy ? "Translating…" : target === "hi" ? "अनुवाद करें" : "Translate to my language"}
        </button>
      ) : null}
      {current ? (
        <div lang={target} className="space-y-2 rounded-xl bg-surface p-3 text-sm">
          <p>{current}</p>
          <ReadAloud
            text={current}
            label={target === "hi" ? "अनुवाद सुनें" : "Read translation aloud"}
          />
        </div>
      ) : null}
      {failed ? (
        <p role="alert" className="text-sm text-terracotta-deep">
          Translation is unavailable. Try again.
        </p>
      ) : null}
    </div>
  );
}
