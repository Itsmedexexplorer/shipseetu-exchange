CREATE TABLE public.exchange_request_limits (
  owner uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operation text NOT NULL,
  window_start timestamptz NOT NULL,
  calls integer NOT NULL,
  PRIMARY KEY (owner, operation)
);
ALTER TABLE public.exchange_request_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exchange_request_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.exchange_request_limits TO service_role;

CREATE FUNCTION public.exchange_take_request_slot(account_id uuid, feature text)
RETURNS boolean LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  current_window timestamptz := date_trunc('minute', clock_timestamp());
  request_limit integer := CASE feature
    WHEN 'transcription' THEN 6
    WHEN 'listing' THEN 4
    WHEN 'coach' THEN 6
    WHEN 'photo-status' THEN 30
    WHEN 'photo-upload' THEN 8
    WHEN 'photo-clean' THEN 5
    WHEN 'product-write' THEN 20
    WHEN 'inquiry-write' THEN 15
  END;
BEGIN
  IF request_limit IS NULL OR account_id IS NULL THEN RETURN false; END IF;
  INSERT INTO public.exchange_request_limits AS usage (owner, operation, window_start, calls)
  VALUES (account_id, feature, current_window, 1)
  ON CONFLICT (owner, operation) DO UPDATE SET
    window_start = excluded.window_start,
    calls = CASE WHEN usage.window_start = excluded.window_start THEN usage.calls + 1 ELSE 1 END
  WHERE usage.window_start < excluded.window_start
    OR (usage.window_start = excluded.window_start AND usage.calls < request_limit);
  RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION public.exchange_take_request_slot(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.exchange_take_request_slot(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.exchange_take_ai_slot(account_id uuid, feature text)
RETURNS boolean LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  today date := (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
  daily_limit integer := CASE feature
    WHEN 'transcription' THEN 20 WHEN 'listing' THEN 15 WHEN 'coach' THEN 20 WHEN 'photo-clean' THEN 6
  END;
BEGIN
  IF daily_limit IS NULL THEN RETURN false; END IF;
  INSERT INTO public.exchange_ai_usage AS usage (owner, usage_day, operation, calls)
  VALUES (account_id, today, feature, 1)
  ON CONFLICT (owner, usage_day, operation) DO UPDATE SET calls = usage.calls + 1
  WHERE usage.calls < daily_limit;
  RETURN FOUND;
END $$;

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
  IF claim IS NOT NULL AND NOT public.exchange_take_ai_slot(account_id, 'photo-clean') THEN
    RAISE EXCEPTION USING ERRCODE = 'PT429',
      MESSAGE = 'You’ve reached today’s photo cleanup limit. Try again after midnight IST.';
  END IF;
  RETURN claim;
END $$;

CREATE SCHEMA IF NOT EXISTS exchange_internal;
REVOKE ALL ON SCHEMA exchange_internal FROM PUBLIC, anon, authenticated;

CREATE FUNCTION exchange_internal.guard_market_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  account_id uuid := auth.uid();
  operation text;
BEGIN
  IF account_id IS NULL THEN RETURN NULL; END IF;
  IF TG_TABLE_NAME = 'products' THEN
    operation := 'product-write';
    -- Existing live listings can still change stock without rewriting their text.
    IF TG_OP <> 'DELETE' AND NEW.status IN ('published', 'soldout') THEN
      IF TG_OP = 'INSERT' OR OLD.status NOT IN ('published', 'soldout') OR
        (NEW.title, NEW.description, NEW.price) IS DISTINCT FROM (OLD.title, OLD.description, OLD.price)
      THEN
        IF length(btrim(coalesce(NEW.title, ''))) > 80 OR
          coalesce(NEW.title, '') !~ '[[:alnum:]]' OR
          length(btrim(coalesce(NEW.description, ''))) > 800 OR
          coalesce(NEW.description, '') !~ '[[:alnum:]]' OR
          coalesce(NEW.price, '') !~ '^[1-9][0-9]{0,6}$'
        THEN
          RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 'Add a title, description, and a valid price to publish.';
        END IF;
      END IF;
    END IF;
  ELSE
    operation := 'inquiry-write';
  END IF;

  IF NOT public.exchange_take_request_slot(account_id, operation) THEN
    RAISE EXCEPTION USING ERRCODE = 'PT429', MESSAGE = 'Too many updates. Wait a minute and try again.';
  END IF;
  RETURN NULL;
END $$;

REVOKE ALL ON FUNCTION exchange_internal.guard_market_write() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER exchange_guard_product_writes AFTER INSERT OR UPDATE OR DELETE ON public.products
FOR EACH ROW EXECUTE FUNCTION exchange_internal.guard_market_write();
CREATE TRIGGER exchange_guard_inquiry_writes AFTER INSERT OR UPDATE OR DELETE ON public.inquiries
FOR EACH ROW EXECUTE FUNCTION exchange_internal.guard_market_write();
