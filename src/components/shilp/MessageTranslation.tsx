import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Languages } from "lucide-react";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { translateExchangeText } from "@/lib/artisan-ai.functions";
import { translateOnDevice } from "@/lib/browser-translation";
import { useT } from "@/lib/i18n";
import { useShilp, type LangCode } from "@/lib/shilp-store";
import { ReadAloud } from "./VoiceAssist";

const languages: Record<LangCode, string> = {
  en: "English",
  hi: "हिंदी",
  kn: "ಕನ್ನಡ",
  ta: "தமிழ்",
  te: "తెలుగు",
  mr: "मराठी",
};

export function ContentTranslation({
  texts,
  listing = false,
}: {
  texts: string[];
  listing?: boolean;
}) {
  const { language, signedIn, guestPreview } = useShilp();
  const t = useT();
  const [selected, setSelected] = useState<LangCode>();
  const target = selected ?? language ?? "en";
  const translate = useServerFn(translateExchangeText);
  const [answer, setAnswer] = useState<{ key: string; values?: string[]; error?: string }>();
  const [busy, setBusy] = useState(false);
  const key = JSON.stringify([target, texts]);
  const current = answer?.key === key ? answer : undefined;

  async function run() {
    setBusy(true);
    setAnswer(undefined);
    try {
      const values = await translateOnDevice(texts, target).catch(() => undefined);
      if (values?.every((value) => value.trim())) {
        setAnswer({ key, values });
      } else if (signedIn && !guestPreview) {
        const result = await translate({ data: { texts, language: target } });
        setAnswer(
          "translations" in result
            ? { key, values: result.translations }
            : { key, error: result.error },
        );
      } else {
        setAnswer({ key, error: guestPreview ? "unsupported" : "signIn" });
      }
    } catch {
      setAnswer({ key, error: "busy" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={target}
          disabled={busy}
          onValueChange={(value) => setSelected(value as LangCode)}
        >
          <SelectTrigger
            aria-label={t("translate.language")}
            className="h-11 w-auto min-w-28 rounded-full bg-surface"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-2xl">
            {Object.entries(languages).map(([code, label]) => (
              <SelectItem key={code} value={code} className="min-h-10 rounded-xl">
                <span lang={code}>{label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run()}
          className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/20 bg-surface px-4 text-sm font-semibold disabled:opacity-60"
        >
          <Languages size={16} aria-hidden="true" />
          {busy ? t("translate.working") : t(listing ? "translate.listing" : "translate.action")}
        </button>
      </div>
      <div aria-live="polite" aria-busy={busy}>
        {current?.values ? (
          <div
            lang={target}
            className="space-y-2 rounded-2xl border border-forest/15 bg-surface p-3 text-sm"
          >
            {current.values.map((value, index) => (
              <p
                key={index}
                className={`wrap-anywhere whitespace-pre-wrap ${listing && index === 0 ? "text-base font-bold" : ""}`}
              >
                {value}
              </p>
            ))}
            <ReadAloud
              text={current.values.join(". ")}
              label={t("translate.listen")}
              locale={target}
            />
          </div>
        ) : null}
        {current?.error ? (
          <p className="text-sm text-terracotta-deep">
            {t(`translate.${current.error}`)}
            {current.error === "signIn" ? (
              <>
                {" "}
                <Link to="/auth" className="font-semibold underline">
                  {t("market.signIn")}
                </Link>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function MessageTranslation({ text }: { text: string }) {
  return (
    <div className="space-y-2">
      <p className="text-sm wrap-anywhere whitespace-pre-wrap">{text}</p>
      <ContentTranslation texts={[text]} />
    </div>
  );
}
