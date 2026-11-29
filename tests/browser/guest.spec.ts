import { expect, test } from "@playwright/test";
import { guestPreviewUrl } from "../../playwright.config";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("lets a local guest turn the sample story and photo into an offline draft", async ({
  page,
}) => {
  await page.route("http://127.0.0.1:4193/rest/v1/products**", (route) =>
    route.fulfill({ json: [] }),
  );
  const liveWrites: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      /\/rest\/v1\/rpc|\/api\/enhance-photo|\/api\/listing-photos/.test(request.url())
    ) {
      liveWrites.push(request.url());
    }
  });
  await page.goto(`${guestPreviewUrl}/auth?next=%2Fsetup`);
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await page.getByLabel("Your name").fill("CI Artisan");
  await page.getByRole("button", { name: "Open my studio" }).click();
  await page.getByText("Start a listing", { exact: true }).click();
  await page.getByRole("button", { name: "Use a sample story" }).click();
  await page.getByRole("button", { name: "Add a photo" }).click();
  await page.getByRole("button", { name: "Use sample", exact: true }).click();
  await page.getByRole("button", { name: "Use this photo" }).click();
  await expect(page.getByRole("heading", { name: "Your sample draft" })).toBeVisible();
  expect(liveWrites).toEqual([]);
});
