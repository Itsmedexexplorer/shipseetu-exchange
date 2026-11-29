CREATE TABLE public.product_keys (product_id text PRIMARY KEY, key_hash text NOT NULL);
CREATE TABLE public.inquiry_keys (inquiry_id text PRIMARY KEY, key_hash text NOT NULL);
GRANT ALL ON public.product_keys TO service_role;
GRANT ALL ON public.inquiry_keys TO service_role;
ALTER TABLE public.product_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Demo app can add products" ON public.products;
DROP POLICY IF EXISTS "Demo app can update products" ON public.products;
DROP POLICY IF EXISTS "Demo app can delete products" ON public.products;
DROP POLICY IF EXISTS "Demo app can add inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Demo app can update inquiries" ON public.inquiries;
REVOKE INSERT, UPDATE, DELETE ON public.products FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.inquiries FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public._hk(k text) RETURNS text LANGUAGE sql IMMUTABLE
SET search_path = public, extensions AS $$ SELECT encode(extensions.digest(k, 'sha256'), 'hex') $$;

CREATE OR REPLACE FUNCTION public.save_product(p jsonb, k text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE pid text := p->>'id'; h text;
BEGIN
  IF k IS NULL OR length(k) < 20 OR pid IS NULL OR pid = '' THEN RAISE EXCEPTION 'invalid'; END IF;
  SELECT key_hash INTO h FROM product_keys WHERE product_id = pid;
  IF h IS NOT NULL AND h <> _hk(k) THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF h IS NULL AND EXISTS (SELECT 1 FROM products WHERE id = pid) THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF h IS NULL THEN INSERT INTO product_keys VALUES (pid, _hk(k)); END IF;
  INSERT INTO products (id,title,description,image,price,status,category,material,craft,keywords,seller,created_at_ms)
  VALUES (pid, coalesce(p->>'title',''), coalesce(p->>'description',''), coalesce(p->>'image',''),
    coalesce(p->>'price','0'), coalesce(p->>'status','published'), coalesce(p->>'category',''),
    coalesce(p->>'material',''), coalesce(p->>'craft',''), coalesce(p->'keywords','[]'),
    coalesce(p->'seller','{}'), coalesce((p->>'created_at_ms')::bigint,0))
  ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description, image=EXCLUDED.image,
    price=EXCLUDED.price, status=EXCLUDED.status, category=EXCLUDED.category, material=EXCLUDED.material,
    craft=EXCLUDED.craft, keywords=EXCLUDED.keywords, seller=EXCLUDED.seller;
END $$;

CREATE OR REPLACE FUNCTION public.set_product_status(pid text, s text, k text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM product_keys WHERE product_id = pid AND key_hash = _hk(k)) THEN RAISE EXCEPTION 'not allowed'; END IF;
  UPDATE products SET status = s WHERE id = pid;
END $$;

CREATE OR REPLACE FUNCTION public.delete_product(pid text, k text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM product_keys WHERE product_id = pid AND key_hash = _hk(k)) THEN RAISE EXCEPTION 'not allowed'; END IF;
  DELETE FROM products WHERE id = pid;
  DELETE FROM product_keys WHERE product_id = pid;
END $$;

CREATE OR REPLACE FUNCTION public.save_inquiry(i jsonb, k text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE iid text := i->>'id';
BEGIN
  IF k IS NULL OR length(k) < 20 OR iid IS NULL OR iid = '' THEN RAISE EXCEPTION 'invalid'; END IF;
  IF EXISTS (SELECT 1 FROM inquiries WHERE id = iid) THEN RAISE EXCEPTION 'exists'; END IF;
  INSERT INTO inquiry_keys VALUES (iid, _hk(k));
  INSERT INTO inquiries SELECT * FROM jsonb_populate_record(NULL::inquiries, i || jsonb_build_object('created_at', now()));
END $$;

CREATE OR REPLACE FUNCTION public.patch_inquiry(iid text, p jsonb, k text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  IF NOT (EXISTS (SELECT 1 FROM inquiry_keys WHERE inquiry_id = iid AND key_hash = _hk(k))
       OR EXISTS (SELECT 1 FROM inquiries q JOIN product_keys pk ON pk.product_id = q.product_id
                  WHERE q.id = iid AND pk.key_hash = _hk(k))) THEN RAISE EXCEPTION 'not allowed'; END IF;
  UPDATE inquiries SET status = coalesce(p->>'status', status),
    offer_price = coalesce(p->>'offer_price', offer_price),
    agreed_price = coalesce(p->>'agreed_price', agreed_price),
    offers = coalesce(p->'offers', offers)
  WHERE id = iid;
END $$;

REVOKE ALL ON FUNCTION public.save_product(jsonb,text), public.set_product_status(text,text,text), public.delete_product(text,text),
  public.save_inquiry(jsonb,text), public.patch_inquiry(text,jsonb,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_product(jsonb,text), public.set_product_status(text,text,text), public.delete_product(text,text),
  public.save_inquiry(jsonb,text), public.patch_inquiry(text,jsonb,text) TO anon, authenticated;