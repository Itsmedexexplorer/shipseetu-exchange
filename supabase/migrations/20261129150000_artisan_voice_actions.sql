ALTER TABLE public.products ADD COLUMN stock_count integer
  CHECK (stock_count BETWEEN 0 AND 99999);
ALTER TABLE public.inquiries ADD COLUMN replies jsonb
  CHECK (jsonb_typeof(replies) = 'array');

-- Keep the existing media validation and ownership checks for every publish.
ALTER FUNCTION public.save_product(jsonb) RENAME TO save_product_with_media;
REVOKE ALL ON FUNCTION public.save_product_with_media(jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.save_product(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  amount integer := (p->>'stock_count')::integer;
  requested_status text := coalesce(p->>'status', 'published');
BEGIN
  IF p ? 'stock_count' AND requested_status = 'published' AND amount = 0 THEN
    p := p || jsonb_build_object('status', 'soldout');
  ELSIF requested_status = 'soldout' AND amount > 0 THEN
    RAISE EXCEPTION 'invalid stock';
  END IF;
  PERFORM public.save_product_with_media(p);
  UPDATE public.products SET stock_count = CASE
    WHEN p ? 'stock_count' THEN amount
    WHEN status = 'soldout' AND stock_count IS NOT NULL THEN 0
    WHEN status = 'published' AND stock_count = 0 THEN NULL
    ELSE stock_count END
  WHERE id = p->>'id'
    AND (p ? 'stock_count' OR stock_count IS NOT NULL);
END $$;

CREATE OR REPLACE FUNCTION public.set_product_status(pid text, s text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.owns_product(pid) OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF s IS NULL OR s NOT IN ('published', 'soldout', 'draft') THEN
    RAISE EXCEPTION 'invalid listing status';
  END IF;
  UPDATE public.products SET status = s, stock_count = CASE
    WHEN s = 'soldout' AND stock_count IS NOT NULL THEN 0
    WHEN s = 'published' AND stock_count = 0 THEN NULL
    ELSE stock_count END
  WHERE id = pid;
END $$;

CREATE FUNCTION public.set_product_stock(
  pid text, expected_status text, expected_count integer, next_status text, next_count integer
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE item public.products%ROWTYPE;
BEGIN
  IF NOT public.owns_product(pid) OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF next_status IS NULL OR next_status NOT IN ('published', 'soldout')
    OR next_count NOT BETWEEN 0 AND 99999
    OR (next_status = 'published' AND next_count = 0)
    OR (next_status = 'soldout' AND next_count > 0) THEN
    RAISE EXCEPTION 'invalid stock';
  END IF;
  SELECT * INTO item FROM public.products WHERE id = pid FOR UPDATE;
  IF NOT FOUND OR item.status NOT IN ('published', 'soldout') THEN
    RAISE EXCEPTION 'listing unavailable';
  END IF;
  IF item.status = next_status AND item.stock_count IS NOT DISTINCT FROM next_count THEN RETURN; END IF;
  IF item.status IS DISTINCT FROM expected_status OR item.stock_count IS DISTINCT FROM expected_count THEN
    RAISE EXCEPTION 'stock changed';
  END IF;
  UPDATE public.products SET status = next_status, stock_count = next_count WHERE id = pid;
END $$;

CREATE FUNCTION public.reply_to_inquiry(iid text, request_id uuid, message text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  inquiry public.inquiries%ROWTYPE;
  entry jsonb;
BEGIN
  SELECT * INTO inquiry FROM public.inquiries WHERE id = iid FOR UPDATE;
  IF NOT FOUND OR NOT public.owns_product(inquiry.product_id)
    OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF request_id IS NULL OR message IS NULL OR length(btrim(message)) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'invalid reply';
  END IF;
  SELECT value INTO entry FROM jsonb_array_elements(coalesce(inquiry.replies, '[]'::jsonb))
    WHERE value->>'id' = request_id::text;
  IF FOUND THEN RETURN entry; END IF;
  entry := jsonb_build_object('id', request_id, 'text', btrim(message),
    'at', (extract(epoch FROM clock_timestamp()) * 1000)::bigint);
  UPDATE public.inquiries SET replies = coalesce(replies, '[]'::jsonb) || jsonb_build_array(entry)
    WHERE id = iid;
  RETURN entry;
END $$;

CREATE FUNCTION public.send_exchange_offer(
  iid text, request_id uuid, side text, amount text, message text, expected_count integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  inquiry public.inquiries%ROWTYPE;
  history jsonb;
  entry jsonb;
  me uuid := auth.uid();
BEGIN
  SELECT * INTO inquiry FROM public.inquiries WHERE id = iid FOR UPDATE;
  IF NOT FOUND OR me IS NULL OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true'
    OR NOT (CASE side
      WHEN 'artisan' THEN public.owns_product(inquiry.product_id)
      WHEN 'buyer' THEN EXISTS (SELECT 1 FROM public.inquiry_keys WHERE inquiry_id = iid AND owner = me)
      ELSE false END) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF request_id IS NULL OR amount IS NULL OR amount !~ '^[1-9][0-9]{0,6}$'
    OR message IS NULL OR length(message) > 400 THEN
    RAISE EXCEPTION 'invalid offer';
  END IF;
  history := coalesce(inquiry.offers, '[]'::jsonb);
  SELECT value INTO entry FROM jsonb_array_elements(history)
    WHERE value->>'id' = request_id::text AND value->>'by' = side;
  IF FOUND THEN RETURN entry; END IF;
  IF inquiry.status IN ('accepted', 'completed') OR expected_count IS DISTINCT FROM jsonb_array_length(history)
    OR history->(-1)->>'by' = side OR (side = 'artisan' AND jsonb_array_length(history) = 0) THEN
    RAISE EXCEPTION 'offer changed';
  END IF;
  entry := jsonb_build_object('id', request_id, 'by', side, 'price', amount,
    'note', btrim(message), 'at', (extract(epoch FROM clock_timestamp()) * 1000)::bigint);
  UPDATE public.inquiries SET offers = history || jsonb_build_array(entry),
    offer_price = amount, status = 'negotiating'
    WHERE id = iid;
  RETURN entry;
END $$;

REVOKE ALL ON FUNCTION public.save_product(jsonb),
  public.set_product_stock(text,text,integer,text,integer), public.reply_to_inquiry(text,uuid,text),
  public.send_exchange_offer(text,uuid,text,text,text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_product(jsonb),
  public.set_product_stock(text,text,integer,text,integer), public.reply_to_inquiry(text,uuid,text),
  public.send_exchange_offer(text,uuid,text,text,text,integer) TO authenticated;
