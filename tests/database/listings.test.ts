import { afterAll, beforeAll, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const migrations = new URL("../../supabase/migrations/", import.meta.url);

beforeAll(async () => {
  // Stand-ins for the roles and schemas provisioned by Supabase itself.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key);
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
    grant usage on schema auth to public;
    create publication supabase_realtime;
  `);
  const files = (await readdir(migrations)).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) await db.exec(await readFile(new URL(file, migrations), "utf8"));
}, 30_000);

afterAll(() => db.close());

async function owner() {
  const id = randomUUID();
  await db.query("insert into auth.users values ($1)", [id]);
  return id;
}

async function asRole<T>(role: "anon" | "authenticated" | "service_role", run: () => Promise<T>) {
  await db.exec(`set role ${role}`);
  try {
    return await run();
  } finally {
    await db.exec("reset role");
  }
}

async function reserve(account: string, photo: string, hash = "fixture") {
  const { rows } = await db.query<{ remaining: number }>(
    "select public.exchange_reserve_photo($1, $2, $3) as remaining",
    [account, photo, hash],
  );
  return rows[0]?.remaining;
}

test("limits each account to three uploads and preserves its slot on exact retry", async () => {
  const account = await owner();
  const another = await owner();
  const photo = randomUUID();
  await asRole("service_role", async () => {
    expect(await reserve(account, photo)).toBe(2);
    expect(await reserve(account, randomUUID())).toBe(1);
    expect(await reserve(account, randomUUID())).toBe(0);
    expect(await reserve(account, randomUUID())).toBe(-1);
    expect(await reserve(account, photo)).toBe(0);
    expect(await reserve(account, photo, "changed")).toBe(-2);
    expect(await reserve(another, photo)).toBe(-2);
    expect(await reserve(another, randomUUID())).toBe(2);
  });
});

test("only the listing owner can attach their verified photo and publishing makes just that photo public", async () => {
  const account = await owner();
  const another = await owner();
  const photo = randomUUID();
  const listing = randomUUID();
  const original = `/api/listing-photo/${photo}/original`;
  const studio = `/api/listing-photo/${photo}/studio`;
  const save = (image: string, status: string) =>
    db.query("select public.save_product($1::jsonb)", [
      JSON.stringify({ id: listing, image, status }),
    ]);
  const readOwner = async (image: string) =>
    (
      await db.query<{ owner: string | null }>(
        "select public.exchange_public_photo_owner($1) as owner",
        [image],
      )
    ).rows[0]?.owner;
  const readListing = async () =>
    (await db.query("select image from public.products where id = $1", [listing])).rows;
  const identify = (id: string) =>
    db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);

  await asRole("service_role", async () => {
    await reserve(account, photo);
    await db.query("update public.exchange_listing_photos set uploaded = true where id = $1", [
      photo,
    ]);
    expect(await readOwner(original)).toBeNull();
  });
  await asRole("authenticated", async () => {
    await identify(another);
    await expect(save(original, "published")).rejects.toThrow("upload an image first");
    await identify(account);
    await expect(save(studio, "published")).rejects.toThrow("upload an image first");
    await save(original, "draft");
    await expect(readOwner(original)).rejects.toThrow("permission denied");
  });
  await asRole("anon", async () => expect(await readListing()).toEqual([]));
  await asRole("service_role", async () => expect(await readOwner(original)).toBeNull());
  await asRole("authenticated", async () => {
    await identify(account);
    await save(original, "published");
    await identify(another);
    await expect(save(original, "published")).rejects.toThrow("not allowed");
  });
  await asRole("anon", async () => expect(await readListing()).toEqual([{ image: original }]));
  await asRole("service_role", async () => {
    expect(await readOwner(original)).toBe(account);
    expect(await readOwner(studio)).toBeNull();
  });
});
