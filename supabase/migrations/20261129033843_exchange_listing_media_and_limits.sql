-- User uploads are private until an account attaches a specific version to a public listing.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('listing-photos', 'listing-photos', false, 4000000, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.exchange_listing_photos (
  id uuid PRIMARY KEY,
  owner uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  upload_day date NOT NULL,
  sha256 text NOT NULL,
  uploaded boolean NOT NULL DEFAULT false,
  cleaned boolean NOT NULL DEFAULT false,
  edit_attempts smallint NOT NULL DEFAULT 0,
  edit_started_at timestamptz
);
CREATE INDEX exchange_listing_photos_owner_day_idx
ON public.exchange_listing_photos (owner, upload_day);
CREATE INDEX exchange_published_photo_idx ON public.products (md5(image))
WHERE status IN ('published', 'soldout');

CREATE TABLE public.exchange_ai_usage (
  owner uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  usage_day date,
  operation text,
  calls smallint NOT NULL,
  PRIMARY KEY (owner, usage_day, operation)
);
ALTER TABLE public.exchange_listing_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exchange_listing_photos, public.exchange_ai_usage FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.exchange_listing_photos, public.exchange_ai_usage TO service_role;

CREATE FUNCTION public.exchange_reserve_photo(account_id uuid, photo_id uuid, image_hash text)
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
    IF existing.owner <> account_id OR existing.sha256 <> image_hash THEN
      RETURN -2;
    END IF;
    RETURN greatest(0, 3 - used);
  END IF;
  IF used >= 3 THEN RETURN -1; END IF;
  INSERT INTO public.exchange_listing_photos (id, owner, upload_day, sha256)
  VALUES (photo_id, account_id, today, image_hash);
  RETURN 2 - used;
END $$;

CREATE FUNCTION public.exchange_take_ai_slot(account_id uuid, feature text)
RETURNS boolean LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  today date := (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
  daily_limit integer := CASE feature WHEN 'transcription' THEN 20 WHEN 'listing' THEN 15 WHEN 'coach' THEN 20 END;
BEGIN
  IF daily_limit IS NULL THEN RETURN false; END IF;
  INSERT INTO public.exchange_ai_usage AS usage (owner, usage_day, operation, calls)
  VALUES (account_id, today, feature, 1)
  ON CONFLICT (owner, usage_day, operation) DO UPDATE SET calls = usage.calls + 1
  WHERE usage.calls < daily_limit;
  RETURN FOUND;
END $$;

CREATE FUNCTION public.exchange_claim_photo_edit(account_id uuid, photo_id uuid)
RETURNS timestamptz LANGUAGE sql SET search_path = '' AS $$
  UPDATE public.exchange_listing_photos
  SET edit_attempts = edit_attempts + 1, edit_started_at = clock_timestamp()
  WHERE id = photo_id AND owner = account_id AND uploaded AND NOT cleaned AND edit_attempts < 2
    AND (edit_started_at IS NULL OR edit_started_at < clock_timestamp() - interval '2 minutes')
  RETURNING edit_started_at
$$;

CREATE FUNCTION public.exchange_public_photo_owner(photo_url text)
RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT photo.owner
  FROM public.exchange_listing_photos AS photo
  WHERE photo.uploaded
    AND photo.id = substring(photo_url from 20 for 36)::uuid
    AND (
      photo_url = '/api/listing-photo/' || photo.id::text || '/original'
      OR (photo.cleaned AND photo_url = '/api/listing-photo/' || photo.id::text || '/studio')
    )
    AND EXISTS (
      SELECT 1 FROM public.products
      WHERE status IN ('published', 'soldout') AND md5(image) = md5(photo_url) AND image = photo_url
    )
$$;

REVOKE EXECUTE ON FUNCTION public.exchange_reserve_photo(uuid, uuid, text),
  public.exchange_take_ai_slot(uuid, text), public.exchange_claim_photo_edit(uuid, uuid),
  public.exchange_public_photo_owner(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.exchange_reserve_photo(uuid, uuid, text),
  public.exchange_take_ai_slot(uuid, text), public.exchange_claim_photo_edit(uuid, uuid),
  public.exchange_public_photo_owner(text) TO service_role;

CREATE OR REPLACE FUNCTION public.save_product(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  pid text := p->>'id';
  me uuid := auth.uid();
  existing_owner uuid;
  existing_image text;
  listing_image text := coalesce(p->>'image', '');
  listing_status text := coalesce(p->>'status', 'published');
BEGIN
  IF me IS NULL OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'sign in required';
  END IF;
  IF pid IS NULL OR pid = '' OR length(pid) > 80 THEN RAISE EXCEPTION 'invalid listing'; END IF;
  IF listing_status NOT IN ('draft', 'published', 'soldout') THEN RAISE EXCEPTION 'invalid listing status'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('exchange-product:' || pid, 0));
  SELECT owner INTO existing_owner FROM public.product_keys WHERE product_id = pid;
  IF FOUND THEN
    IF existing_owner IS DISTINCT FROM me THEN RAISE EXCEPTION 'not allowed'; END IF;
    SELECT image INTO existing_image FROM public.products WHERE id = pid;
  ELSIF EXISTS (SELECT 1 FROM public.products WHERE id = pid) THEN
    RAISE EXCEPTION 'not allowed';
  ELSE
    INSERT INTO public.product_keys (product_id, owner) VALUES (pid, me);
  END IF;
  IF listing_image <> '' AND listing_image IS DISTINCT FROM existing_image THEN
    IF listing_image !~ '^/api/listing-photo/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(original|studio)$' THEN
      RAISE EXCEPTION 'upload an image first';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.exchange_listing_photos AS photo
      WHERE photo.id = substring(listing_image from 20 for 36)::uuid AND photo.owner = me
        AND photo.uploaded AND (right(listing_image, 7) = 'riginal' OR photo.cleaned)
    ) THEN
      RAISE EXCEPTION 'upload an image first';
    END IF;
  END IF;
  INSERT INTO public.products (id,title,description,image,price,status,category,material,craft,keywords,seller,created_at_ms)
  VALUES (pid, coalesce(p->>'title',''), coalesce(p->>'description',''), listing_image,
    coalesce(p->>'price','0'), listing_status, coalesce(p->>'category',''),
    coalesce(p->>'material',''), coalesce(p->>'craft',''), coalesce(p->'keywords','[]'),
    coalesce(p->'seller','{}'), coalesce((p->>'created_at_ms')::bigint,0))
  ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description, image=EXCLUDED.image,
    price=EXCLUDED.price, status=EXCLUDED.status, category=EXCLUDED.category,
    material=EXCLUDED.material, craft=EXCLUDED.craft, keywords=EXCLUDED.keywords, seller=EXCLUDED.seller;
END $$;
