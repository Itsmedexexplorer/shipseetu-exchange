import { expect, test } from "@playwright/test";
import { productionUrl } from "../../playwright.config";

const listing = {
  id: "ci-pottery",
  title: "Handmade Clay Bowl",
  description: "A hand-thrown bowl.",
  image: "",
  price: "340",
  status: "published",
  craft: "Pottery",
  category: "Home",
  material: "Clay",
  keywords: ["clay"],
  created_at_ms: 1,
  seller: { name: "CI Artisan", location: "Pune", craft: "Pottery" },
};

test("loads the public catalog, preserves a search, and requests sign-in to contact a maker", async ({
  page,
}) => {
  await page.route("http://127.0.0.1:4193/rest/v1/products**", (route) =>
    route.fulfill({ json: [listing] }),
  );
  await page.goto(`${productionUrl}/market`);
  await expect(page.getByRole("heading", { name: "Marketplace", exact: true })).toBeVisible();
  const card = page.getByRole("link", { name: /handmade clay bowl/i });
  await expect(card).toBeVisible();
  await page.getByPlaceholder("Search crafts").fill("clay");
  await expect(page).toHaveURL(/q=clay/);
  await card.click();
  await expect(page.getByRole("heading", { name: listing.title })).toBeVisible();
  await page.goBack();
  await expect(page.getByPlaceholder("Search crafts")).toHaveValue("clay");
  await card.click();
  await page.getByRole("button", { name: "Contact maker" }).click();
  await expect(page).toHaveURL(
    (url) => url.pathname === "/auth" && url.searchParams.get("next") === `/inquiry/${listing.id}`,
  );
});

test("keeps private routes and media APIs protected in a production build", async ({
  page,
  request,
}) => {
  const health = await request.get(`${productionUrl}/api/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok" });
  const unauthenticated = await request.get(`${productionUrl}/voice`, {
    maxRedirects: 0,
    headers: { cookie: "shilpsetu_guest_preview=1" },
  });
  expect(unauthenticated.status()).toBe(307);
  expect(unauthenticated.headers()["location"]).toContain("/auth?next=");
  for (const path of ["/api/listing-photos", "/api/enhance-photo"]) {
    const response = await request.post(`${productionUrl}${path}`, { data: {} });
    expect(response.status()).toBe(401);
  }
  await page.goto(`${productionUrl}/auth`);
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue as guest" })).toHaveCount(0);
  const missing = await page.goto(`${productionUrl}/ci-missing-page`);
  expect(missing?.status()).toBe(404);
  await expect(page.getByText("Error 404")).toBeVisible();
});
