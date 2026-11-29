import { supabaseAdmin } from "@/integrations/supabase/client.server";

export class ExchangeApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

type AiFeature = "transcription" | "listing" | "coach";

export async function takeRequestSlot(
  userId: string,
  feature: AiFeature | "photo-status" | "photo-upload" | "photo-clean",
) {
  const { data, error } = await supabaseAdmin.rpc("exchange_take_request_slot", {
    account_id: userId,
    feature,
  });
  if (error)
    throw new ExchangeApiError("This service is temporarily unavailable. Try again shortly.", 503);
  if (!data) throw new ExchangeApiError("Too many requests. Wait a minute and try again.", 429, 60);
}

export async function takeAiSlot(userId: string, feature: AiFeature) {
  const { data, error } = await supabaseAdmin.rpc("exchange_take_ai_slot", {
    account_id: userId,
    feature,
  });
  if (error) throw new ExchangeApiError("AI is temporarily unavailable. Try again shortly.", 503);
  if (!data)
    throw new ExchangeApiError("You’ve reached today’s limit. Try again after midnight IST.", 429);
}
