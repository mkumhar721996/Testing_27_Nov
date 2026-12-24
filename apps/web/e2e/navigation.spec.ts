import { expect, test } from "@playwright/test";

test("a signed-out visitor to Reports is sent to sign in", async ({ page }) => {
  await page.goto("/reports");
  await expect(page).toHaveURL(/\/signin/);
});
