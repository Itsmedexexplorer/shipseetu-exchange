type Availability = "unavailable" | "downloadable" | "downloading" | "available";
type LanguagePair = { sourceLanguage: string; targetLanguage: string };

export async function translateOnDevice(texts: string[], targetLanguage: string) {
  const browser = globalThis as typeof globalThis & {
    Translator?: {
      availability(pair: LanguagePair): Promise<Availability>;
      create(pair: LanguagePair): Promise<{
        translate(text: string): Promise<string>;
        destroy(): void;
      }>;
    };
    LanguageDetector?: {
      create(): Promise<{
        detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]>;
        destroy(): void;
      }>;
    };
  };
  if (!browser.Translator) return;

  const script = [
    ["kn", /\p{Script=Kannada}/u],
    ["ta", /\p{Script=Tamil}/u],
    ["te", /\p{Script=Telugu}/u],
  ] as const;
  const sources: (string | undefined)[] = [];
  const undetected: number[] = [];
  for (const [index, value] of texts.entries()) {
    const matches = script.filter(([, pattern]) => pattern.test(value));
    if (
      matches.length > 1 ||
      (matches.length && /[\p{Script=Latin}\p{Script=Devanagari}]/u.test(value))
    )
      return;
    const source = matches[0]?.[0];
    sources.push(source);
    if (!source) undetected.push(index);
  }
  if (undetected.length) {
    const detector = await browser.LanguageDetector?.create();
    if (!detector) return;
    try {
      for (const index of undetected) {
        const [detected] = await detector.detect(texts[index] ?? "");
        if (!detected || detected.confidence < 0.5 || detected.detectedLanguage === "und") return;
        sources[index] = detected.detectedLanguage;
      }
    } finally {
      detector.destroy();
    }
  }
  const [sourceLanguage] = sources;
  if (!sourceLanguage) return;
  // The server can translate batches with text from multiple source languages.
  if (sources.some((source) => source !== sourceLanguage)) return;
  if (sourceLanguage === targetLanguage) return texts;
  const pair = { sourceLanguage, targetLanguage };
  if ((await browser.Translator.availability(pair)) === "unavailable") return;
  const translator = await browser.Translator.create(pair);
  try {
    return await Promise.all(texts.map((text) => translator.translate(text)));
  } finally {
    translator.destroy();
  }
}
