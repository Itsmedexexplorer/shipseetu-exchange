-- Charge photo cleanup on the lease's IST date so a refund targets the same quota row.
CREATE OR REPLACE FUNCTION public.exchange_claim_photo_edit(account_id uuid, photo_id uuid)
RETURNS timestamptz LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  claim timestamptz;
BEGIN
  UPDATE public.exchange_listing_photos
  SET edit_attempts = edit_attempts + 1, edit_started_at = clock_timestamp()
  WHERE id = photo_id AND owner = account_id AND uploaded AND NOT cleaned AND edit_attempts < 2
    AND (edit_started_at IS NULL OR edit_started_at < clock_timestamp() - interval '2 minutes')
  RETURNING edit_started_at INTO claim;
  IF claim IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.exchange_ai_usage AS usage (owner, usage_day, operation, calls)
  VALUES (account_id, (claim AT TIME ZONE 'Asia/Kolkata')::date, 'photo-clean', 1)
  ON CONFLICT (owner, usage_day, operation) DO UPDATE SET calls = usage.calls + 1
  WHERE usage.calls < 6;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT429',
      MESSAGE = 'You’ve reached today’s photo cleanup limit. Try again after midnight IST.';
  END IF;
  RETURN claim;
END $$;

CREATE FUNCTION public.exchange_refund_photo_edit(account_id uuid, photo_id uuid, claimed_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  UPDATE public.exchange_listing_photos
  SET edit_attempts = edit_attempts - 1, edit_started_at = NULL
  WHERE id = photo_id AND owner = account_id AND edit_started_at = claimed_at
    AND NOT cleaned AND edit_attempts > 0;
  IF NOT FOUND THEN RETURN; END IF;

  UPDATE public.exchange_ai_usage
  SET calls = calls - 1
  WHERE owner = account_id AND usage_day = (claimed_at AT TIME ZONE 'Asia/Kolkata')::date
    AND operation = 'photo-clean' AND calls > 0;
END $$;

REVOKE ALL ON FUNCTION public.exchange_refund_photo_edit(uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.exchange_refund_photo_edit(uuid, uuid, timestamptz) TO service_role;
