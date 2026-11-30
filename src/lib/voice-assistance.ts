import { z } from "zod";
import { cleanText, LIMITS } from "./validate";

export const voiceModes = ["listing", "stock", "offer"] as const;
export type VoiceMode = (typeof voiceModes)[number];
export const speechLanguages = ["en", "hi", "mr", "ta", "te", "kn"] as const;

export const voiceRecordingSchema = z.object({
  text: z.string(),
  detectedLanguage: z.enum(speechLanguages).nullable().optional().catch(null),
  fields: z
    .object({
      title: z.string().optional(),
      price: z.string().optional(),
      stock: z.string().optional(),
      availability: z.enum(["available", "soldout", ""]).optional(),
    })
    .optional(),
});
export type VoiceRecording = z.infer<typeof voiceRecordingSchema>;

export function wholeNumber(value: string, maxDigits: number): number | null {
  const normalized = value.trim();
  if (!/^[0-9]+$/.test(normalized) || normalized.length > maxDigits) return null;
  return Number(normalized);
}

export function confirmedVoiceFields(recording: VoiceRecording) {
  const fields = recording.fields;
  const price = wholeNumber(fields?.price ?? "", LIMITS.price);
  return {
    title: cleanText(fields?.title ?? "", LIMITS.title).trim(),
    price: price !== null && price > 0 ? String(price) : "",
    stock: wholeNumber(fields?.stock ?? "", LIMITS.quantity),
    availability: fields?.availability ?? "",
  };
}

const spokenStockNumbers = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];

export function stockVoiceFields(recording: VoiceRecording) {
  const fields = confirmedVoiceFields(recording);
  if (fields.stock !== null || fields.availability) return fields;

  // Use only complete commands when the transcript arrives without structured fields.
  const text = recording.text
    .trim()
    .toLowerCase()
    .replace(/[.!।]+$/, "")
    .trim();
  if (/^(?:mark (?:as )?)?(?:out of stock|sold out)$/.test(text)) {
    return { ...fields, availability: "soldout" as const };
  }
  if (/^(?:mark (?:as )?)?(?:back in stock|available)$/.test(text)) {
    return { ...fields, availability: "available" as const };
  }
  const quantity = /^set (?:the )?stock to (\w+)(?: (?:items|units|pieces))?$/.exec(text)?.[1];
  if (!quantity) return fields;
  const spoken = spokenStockNumbers.indexOf(quantity);
  return { ...fields, stock: spoken >= 0 ? spoken : wholeNumber(quantity, LIMITS.quantity) };
}
