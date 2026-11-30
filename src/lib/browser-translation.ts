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

  const sample = texts.join("\n");
  const script = [
    ["kn", /\p{Script=Kannada}/u],
    ["ta", /\p{Script=Tamil}/u],
    ["te", /\p{Script=Telugu}/u],
  ] as const;
  let sourceLanguage: string | undefined = script.find(([, pattern]) => pattern.test(sample))?.[0];
  if (!sourceLanguage && browser.LanguageDetector) {
    const detector = await browser.LanguageDetector.create();
    try {
      const [detected] = await detector.detect(sample);
      if (detected && detected.confidence >= 0.5 && detected.detectedLanguage !== "und")
        sourceLanguage = detected.detectedLanguage;
    } finally {
      detector.destroy();
    }
  }
  if (!sourceLanguage) return;
  // Let the server handle mixed-language content even when one script matches the target.
  if (sourceLanguage === targetLanguage) return;
  const pair = { sourceLanguage, targetLanguage };
  if ((await browser.Translator.availability(pair)) === "unavailable") return;
  const translator = await browser.Translator.create(pair);
  try {
    return await Promise.all(texts.map((text) => translator.translate(text)));
  } finally {
    translator.destroy();
  }
}
