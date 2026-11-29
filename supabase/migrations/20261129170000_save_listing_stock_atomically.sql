-- Keep the listing details and stock in one write so one publish uses one rate-limit slot.
CREATE OR REPLACE FUNCTION public.save_product(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  pid text := p->>'id';
  me uuid := auth.uid();
  existing_owner uuid;
  existing_image text;
  listing_image text := coalesce(p->>'image', '');
  listing_status text := coalesce(p->>'status', 'published');
  amount integer;
BEGIN
  IF me IS NULL OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'sign in required';
  END IF;
  IF pid IS NULL OR length(pid) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'invalid listing';
  END IF;
  IF listing_status NOT IN ('draft', 'published', 'soldout') THEN
    RAISE EXCEPTION 'invalid listing status';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('exchange-product:' || pid, 0));
  SELECT owner INTO existing_owner FROM public.product_keys WHERE product_id = pid;
  IF FOUND THEN
    IF existing_owner IS DISTINCT FROM me THEN RAISE EXCEPTION 'not allowed'; END IF;
    SELECT image, stock_count INTO existing_image, amount FROM public.products WHERE id = pid FOR UPDATE;
  ELSIF EXISTS (SELECT 1 FROM public.products WHERE id = pid) THEN
    RAISE EXCEPTION 'not allowed';
  ELSE
    INSERT INTO public.product_keys (product_id, owner) VALUES (pid, me);
  END IF;
  IF p ? 'stock_count' THEN
    amount := (p->>'stock_count')::integer;
    IF listing_status = 'published' AND amount = 0 THEN
      listing_status := 'soldout';
    ELSIF listing_status = 'soldout' AND amount > 0 THEN
      RAISE EXCEPTION 'invalid stock';
    END IF;
  ELSIF listing_status = 'soldout' AND amount IS NOT NULL THEN
    amount := 0;
  ELSIF listing_status = 'published' AND amount = 0 THEN
    amount := NULL;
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
  INSERT INTO public.products (
    id, title, description, image, price, status, stock_count, category, material, craft, keywords, seller, created_at_ms
  ) VALUES (
    pid, coalesce(p->>'title', ''), coalesce(p->>'description', ''), listing_image,
    coalesce(p->>'price', '0'), listing_status, amount, coalesce(p->>'category', ''),
    coalesce(p->>'material', ''), coalesce(p->>'craft', ''), coalesce(p->'keywords', '[]'),
    coalesce(p->'seller', '{}'), coalesce((p->>'created_at_ms')::bigint, 0)
  ) ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title, description = EXCLUDED.description, image = EXCLUDED.image,
    price = EXCLUDED.price, status = EXCLUDED.status, stock_count = EXCLUDED.stock_count,
    category = EXCLUDED.category, material = EXCLUDED.material, craft = EXCLUDED.craft,
    keywords = EXCLUDED.keywords, seller = EXCLUDED.seller;
END $$;

DROP FUNCTION public.save_product_with_media(jsonb);
