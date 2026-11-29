-- Initial history is derived from the buyer's optional per-piece price.
-- Existing callers can pass the old payload shape, but server-owned fields are rebuilt.
CREATE OR REPLACE FUNCTION public.save_inquiry(i jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  iid text := i->>'id';
  me uuid := auth.uid();
  amount text := coalesce(i->>'offer_price', '');
  created timestamptz := clock_timestamp();
  history jsonb := '[]'::jsonb;
BEGIN
  IF me IS NULL OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'sign in required';
  END IF;
  IF iid IS NULL OR length(iid) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'invalid inquiry';
  END IF;
  IF amount <> '' THEN
    IF amount !~ '^[1-9][0-9]{0,6}$' THEN RAISE EXCEPTION 'invalid offer'; END IF;
    history := jsonb_build_array(jsonb_build_object(
      'by', 'buyer', 'price', amount, 'note', left(coalesce(i->>'message', ''), 400),
      'at', (extract(epoch FROM created) * 1000)::bigint));
  END IF;
  INSERT INTO public.inquiry_keys (inquiry_id, owner) VALUES (iid, me);
  INSERT INTO public.inquiries SELECT * FROM jsonb_populate_record(
    NULL::public.inquiries,
    i || jsonb_build_object(
      'created_at', created, 'status', CASE WHEN amount = '' THEN 'new' ELSE 'negotiating' END,
      'offer_price', amount, 'agreed_price', '', 'offers', history, 'replies', '[]'::jsonb));
END $$;

-- Generic status changes cannot write any negotiation data or reopen a closed deal.
CREATE OR REPLACE FUNCTION public.patch_inquiry(iid text, p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  item public.inquiries%ROWTYPE;
  next_status text := p->>'status';
BEGIN
  IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR (p - 'status') IS DISTINCT FROM '{}'::jsonb
    OR next_status IS NULL OR next_status NOT IN ('contacted', 'completed') THEN
    RAISE EXCEPTION 'invalid inquiry update';
  END IF;
  SELECT * INTO item FROM public.inquiries WHERE id = iid FOR UPDATE;
  IF NOT FOUND OR NOT public.owns_product(item.product_id)
    OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF item.status IN ('accepted', 'completed') AND next_status = 'contacted' THEN
    RAISE EXCEPTION 'inquiry already closed';
  END IF;
  UPDATE public.inquiries SET status = next_status WHERE id = iid;
END $$;

-- Accept the stored latest offer under the same row lock used to append offers.
CREATE FUNCTION public.accept_exchange_offer(
  iid text, side text, expected_count integer, expected_price text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  item public.inquiries%ROWTYPE;
  latest jsonb;
  amount text;
  me uuid := auth.uid();
BEGIN
  SELECT * INTO item FROM public.inquiries WHERE id = iid FOR UPDATE;
  IF NOT FOUND OR me IS NULL OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true'
    OR NOT (CASE side
      WHEN 'artisan' THEN public.owns_product(item.product_id)
      WHEN 'buyer' THEN EXISTS (SELECT 1 FROM public.inquiry_keys WHERE inquiry_id = iid AND owner = me)
      ELSE false END) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  latest := item.offers->(-1);
  amount := latest->>'price';
  IF (latest->>'by') IS DISTINCT FROM (CASE side WHEN 'artisan' THEN 'buyer' ELSE 'artisan' END)
    OR expected_count IS DISTINCT FROM jsonb_array_length(item.offers)
    OR amount IS DISTINCT FROM expected_price
    OR amount IS NULL OR amount !~ '^[1-9][0-9]{0,6}$' THEN
    RAISE EXCEPTION 'offer changed';
  END IF;
  IF item.status = 'accepted' AND item.agreed_price = amount THEN RETURN amount; END IF;
  IF item.status IN ('accepted', 'completed') THEN RAISE EXCEPTION 'inquiry already closed'; END IF;
  UPDATE public.inquiries SET agreed_price = amount, offer_price = amount, status = 'accepted'
  WHERE id = iid;
  RETURN amount;
END $$;

REVOKE ALL ON FUNCTION public.accept_exchange_offer(text,text,integer,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_exchange_offer(text,text,integer,text) TO authenticated;
