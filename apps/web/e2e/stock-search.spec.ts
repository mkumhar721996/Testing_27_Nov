import { expect, test } from "@playwright/test";

test("stocks without a session lands on Sign in and shows no search field", async ({ page }) => {
  await page.goto("/stocks");
  await expect(page).toHaveURL(/\/signin$/);
  await expect(page.getByRole("search")).toHaveCount(0);
});
