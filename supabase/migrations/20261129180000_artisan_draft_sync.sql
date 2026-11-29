CREATE TABLE public.artisan_draft_backups (
  owner uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_id text NOT NULL CHECK (length(profile_id) BETWEEN 1 AND 80),
  edited_at bigint NOT NULL,
  draft jsonb NOT NULL CHECK (jsonb_typeof(draft) = 'object' AND octet_length(draft::text) <= 16000),
  PRIMARY KEY (owner, profile_id)
);
ALTER TABLE public.artisan_draft_backups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.artisan_draft_backups FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.artisan_draft_backups TO authenticated;
CREATE POLICY "Read own draft backups" ON public.artisan_draft_backups
FOR SELECT TO authenticated USING (owner = auth.uid() AND coalesce(auth.jwt()->>'is_anonymous', 'false') <> 'true');

CREATE FUNCTION public.sync_artisan_draft(pid text, revision bigint, snapshot jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'sign in required';
  END IF;
  INSERT INTO public.artisan_draft_backups AS backup(owner, profile_id, edited_at, draft)
  VALUES (auth.uid(), pid, revision, snapshot)
  ON CONFLICT (owner, profile_id) DO UPDATE SET edited_at = excluded.edited_at, draft = excluded.draft
    WHERE backup.edited_at < excluded.edited_at;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.sync_artisan_draft(text,bigint,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_artisan_draft(text,bigint,jsonb) TO authenticated;
