-- Browser previews do not reach this RPC. Only stored original images take an upload slot.
CREATE OR REPLACE FUNCTION public.exchange_reserve_photo(account_id uuid, photo_id uuid, image_hash text)
RETURNS integer LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  today date := (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
  existing public.exchange_listing_photos;
  used integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('exchange-photo:' || account_id::text, 0));
  SELECT count(*) INTO used FROM public.exchange_listing_photos WHERE owner = account_id AND upload_day = today;
  SELECT * INTO existing FROM public.exchange_listing_photos WHERE id = photo_id;
  IF FOUND THEN
    IF existing.owner <> account_id OR existing.sha256 <> image_hash THEN RETURN -2; END IF;
    RETURN greatest(0, 5 - used);
  END IF;
  IF used >= 5 THEN RETURN -1; END IF;
  INSERT INTO public.exchange_listing_photos (id, owner, upload_day, sha256)
  VALUES (photo_id, account_id, today, image_hash);
  RETURN 4 - used;
END $$;

-- A counter survives listing deletion and serializes concurrent creates by the same account.
CREATE TABLE exchange_internal.daily_product_creates (
  owner uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_day date NOT NULL,
  count integer NOT NULL CHECK (count > 0),
  PRIMARY KEY (owner, created_day)
);
REVOKE ALL ON exchange_internal.daily_product_creates FROM PUBLIC, anon, authenticated;

CREATE FUNCTION exchange_internal.guard_daily_product_creates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  account_id uuid := auth.uid();
  today date := (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  IF account_id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO exchange_internal.daily_product_creates AS usage (owner, created_day, count)
  VALUES (account_id, today, 1)
  ON CONFLICT (owner, created_day) DO UPDATE SET count = usage.count + 1
  WHERE usage.count < 5;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT429',
      MESSAGE = 'You’ve created five products today. Try again after midnight IST.';
  END IF;
  RETURN NULL;
END $$;

REVOKE ALL ON FUNCTION exchange_internal.guard_daily_product_creates() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER exchange_daily_product_creates
AFTER INSERT ON public.products
FOR EACH ROW EXECUTE FUNCTION exchange_internal.guard_daily_product_creates();

INSERT INTO exchange_internal.daily_product_creates (owner, created_day, count)
SELECT keys.owner, (product.created_at AT TIME ZONE 'Asia/Kolkata')::date, count(*)::integer
FROM public.products AS product
JOIN public.product_keys AS keys ON keys.product_id = product.id
WHERE (product.created_at AT TIME ZONE 'Asia/Kolkata')::date = (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date
GROUP BY 1, 2;
