import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { bhashiniService, sendBhashini, startBhashini } from "./bhashini.server";
import { takeAiSlot, takeRequestSlot } from "./exchange-usage.server";

export const speechLanguages = ["en", "hi", "mr", "ta", "te", "kn"] as const;

export const startLiveSpeech = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ language: z.enum(speechLanguages) }))
  .handler(async ({ data, context }) => {
    const config = bhashiniService(data.language);
    if (!config) return null;
    await takeRequestSlot(context.userId, "transcription");
    await takeAiSlot(context.userId, "transcription");
    return startBhashini(context.userId, data.language, config);
  });

export const sendLiveSpeech = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      id: z.string().uuid(),
      audio: z
        .string()
        .max(45_000)
        .regex(/^[a-z0-9+/]*={0,2}$/i)
        .refine((text) => text.length % 4 === 0),
      finish: z.boolean(),
    }),
  )
  .handler(({ data, context }) => sendBhashini(context.userId, data.id, data.audio, data.finish));
