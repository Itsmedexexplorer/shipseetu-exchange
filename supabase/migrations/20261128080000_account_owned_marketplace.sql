-- Reconcile exports with the account-based ownership schema used by the app.
CREATE TABLE IF NOT EXISTS public.product_keys (product_id text PRIMARY KEY, key_hash text);
CREATE TABLE IF NOT EXISTS public.inquiry_keys (inquiry_id text PRIMARY KEY, key_hash text);
ALTER TABLE public.product_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_keys, public.inquiry_keys FROM anon, authenticated;
GRANT ALL ON public.product_keys, public.inquiry_keys TO service_role;

DROP POLICY IF EXISTS "Demo app can add products" ON public.products;
DROP POLICY IF EXISTS "Demo app can update products" ON public.products;
DROP POLICY IF EXISTS "Demo app can delete products" ON public.products;
DROP POLICY IF EXISTS "Demo app can add inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Demo app can update inquiries" ON public.inquiries;
REVOKE INSERT, UPDATE, DELETE ON public.products, public.inquiries FROM anon, authenticated;

ALTER TABLE public.product_keys ADD COLUMN IF NOT EXISTS owner uuid;
ALTER TABLE public.inquiry_keys ADD COLUMN IF NOT EXISTS owner uuid;
ALTER TABLE public.product_keys ALTER COLUMN key_hash DROP NOT NULL;
ALTER TABLE public.inquiry_keys ALTER COLUMN key_hash DROP NOT NULL;

DROP FUNCTION IF EXISTS public.save_product(jsonb,text);
DROP FUNCTION IF EXISTS public.set_product_status(text,text,text);
DROP FUNCTION IF EXISTS public.delete_product(text,text);
DROP FUNCTION IF EXISTS public.save_inquiry(jsonb,text);
DROP FUNCTION IF EXISTS public.patch_inquiry(text,jsonb,text);

CREATE OR REPLACE FUNCTION public.can_see_inquiry(iid text, pid text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM inquiry_keys WHERE inquiry_id = iid AND owner = auth.uid())
    OR EXISTS (SELECT 1 FROM product_keys WHERE product_id = pid AND owner = auth.uid()))
$$;

DROP POLICY IF EXISTS "Demo app can read inquiries" ON public.inquiries;
REVOKE ALL ON public.inquiries FROM anon;
DROP POLICY IF EXISTS "Buyer and seller can read inquiry" ON public.inquiries;
CREATE POLICY "Buyer and seller can read inquiry" ON public.inquiries FOR SELECT TO authenticated
  USING (public.can_see_inquiry(id, product_id));

CREATE OR REPLACE FUNCTION public.save_product(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pid text := p->>'id'; o uuid; me uuid := auth.uid();
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
  IF pid IS NULL OR pid = '' OR length(pid) > 80 THEN RAISE EXCEPTION 'invalid'; END IF;
  SELECT owner INTO o FROM product_keys WHERE product_id = pid;
  IF FOUND AND o IS DISTINCT FROM me THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF NOT FOUND AND EXISTS (SELECT 1 FROM products WHERE id = pid) THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF NOT FOUND THEN INSERT INTO product_keys (product_id, owner) VALUES (pid, me); END IF;
  INSERT INTO products (id,title,description,image,price,status,category,material,craft,keywords,seller,created_at_ms)
  VALUES (pid, coalesce(p->>'title',''), coalesce(p->>'description',''), coalesce(p->>'image',''),
    coalesce(p->>'price','0'), coalesce(p->>'status','published'), coalesce(p->>'category',''),
    coalesce(p->>'material',''), coalesce(p->>'craft',''), coalesce(p->'keywords','[]'),
    coalesce(p->'seller','{}'), coalesce((p->>'created_at_ms')::bigint,0))
  ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description, image=EXCLUDED.image,
    price=EXCLUDED.price, status=EXCLUDED.status, category=EXCLUDED.category, material=EXCLUDED.material,
    craft=EXCLUDED.craft, keywords=EXCLUDED.keywords, seller=EXCLUDED.seller;
END $$;

CREATE OR REPLACE FUNCTION public.set_product_status(pid text, s text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM product_keys WHERE product_id = pid AND owner = auth.uid()) THEN RAISE EXCEPTION 'not allowed'; END IF;
  UPDATE products SET status = s WHERE id = pid;
END $$;

CREATE OR REPLACE FUNCTION public.delete_product(pid text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM product_keys WHERE product_id = pid AND owner = auth.uid()) THEN RAISE EXCEPTION 'not allowed'; END IF;
  DELETE FROM products WHERE id = pid;
  DELETE FROM product_keys WHERE product_id = pid;
END $$;

CREATE OR REPLACE FUNCTION public.save_inquiry(i jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE iid text := i->>'id';
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
  IF iid IS NULL OR iid = '' OR length(iid) > 80 THEN RAISE EXCEPTION 'invalid'; END IF;
  IF EXISTS (SELECT 1 FROM inquiries WHERE id = iid) THEN RAISE EXCEPTION 'exists'; END IF;
  INSERT INTO inquiry_keys (inquiry_id, owner) VALUES (iid, auth.uid());
  INSERT INTO inquiries SELECT * FROM jsonb_populate_record(NULL::inquiries, i || jsonb_build_object('created_at', now(), 'status', 'new'));
END $$;

CREATE OR REPLACE FUNCTION public.patch_inquiry(iid text, p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pid text;
BEGIN
  SELECT product_id INTO pid FROM inquiries WHERE id = iid;
  IF NOT FOUND OR NOT public.can_see_inquiry(iid, pid) THEN RAISE EXCEPTION 'not allowed'; END IF;
  UPDATE inquiries SET status = coalesce(p->>'status', status),
    offer_price = coalesce(p->>'offer_price', offer_price),
    agreed_price = coalesce(p->>'agreed_price', agreed_price),
    offers = coalesce(p->'offers', offers)
  WHERE id = iid;
END $$;

REVOKE ALL ON FUNCTION public.save_product(jsonb), public.set_product_status(text,text), public.delete_product(text),
  public.save_inquiry(jsonb), public.patch_inquiry(text,jsonb), public.can_see_inquiry(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_product(jsonb), public.set_product_status(text,text), public.delete_product(text),
  public.save_inquiry(jsonb), public.patch_inquiry(text,jsonb), public.can_see_inquiry(text,text) TO authenticated;
DROP FUNCTION IF EXISTS public._hk(text);
CREATE OR REPLACE FUNCTION public.owns_product(pid text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.product_keys
    WHERE product_id = pid AND owner = auth.uid()
  )
$$;
REVOKE ALL ON FUNCTION public.owns_product(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_product(text) TO authenticated;

DROP POLICY IF EXISTS "Demo app can read products" ON public.products;
DROP POLICY IF EXISTS "Marketplace reads published products" ON public.products;
DROP POLICY IF EXISTS "Artisans read their own products" ON public.products;
CREATE POLICY "Marketplace reads published products" ON public.products
  FOR SELECT TO anon, authenticated USING (status IN ('published', 'soldout'));
CREATE POLICY "Artisans read their own products" ON public.products
  FOR SELECT TO authenticated USING (public.owns_product(id));

CREATE OR REPLACE FUNCTION public.owned_product_ids() RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT product_id FROM public.product_keys WHERE owner = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.owned_product_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owned_product_ids() TO authenticated;
