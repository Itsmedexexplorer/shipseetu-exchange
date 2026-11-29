import { z } from "zod";
import { cleanText, LIMITS } from "./validate";

export const voiceModes = ["listing", "stock", "offer"] as const;
export type VoiceMode = (typeof voiceModes)[number];

export const voiceRecordingSchema = z.object({
  text: z.string(),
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
