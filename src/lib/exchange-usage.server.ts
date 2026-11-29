import { supabaseAdmin } from "@/integrations/supabase/client.server";

export class ExchangeApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function takeAiSlot(userId: string, feature: "transcription" | "listing" | "coach") {
  const { data, error } = await supabaseAdmin.rpc("exchange_take_ai_slot", {
    account_id: userId,
    feature,
  });
  if (error) throw new ExchangeApiError("AI is temporarily unavailable. Try again shortly.", 503);
  if (!data)
    throw new ExchangeApiError("You’ve reached today’s limit. Try again after midnight IST.", 429);
}
