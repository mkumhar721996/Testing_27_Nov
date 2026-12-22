import { expect, test } from "@playwright/test";

test("market overview without a session lands on Sign in", async ({ page }) => {
  await page.goto("/market");
  await expect(page).toHaveURL(/\/signin$/);
  await expect(page.getByRole("heading", { name: "Market overview" })).toHaveCount(0);
});
