import { expect, test } from "@playwright/test";

test("sketch without a session lands on Sign in", async ({ page }) => {
  await page.goto("/sketch");
  await expect(page).toHaveURL(/\/signin$/);
});

// Signing in needs a live Auth0 tenant; the existing specs stub nothing, so this flow runs
// only when E2E_AUTH0_USER and E2E_AUTH0_PASSWORD are provided.
test("sign in, upload a PNG, see the sketch and download it", async ({ page }) => {
  const user = process.env.E2E_AUTH0_USER;
  const password = process.env.E2E_AUTH0_PASSWORD;
  test.skip(!user || !password, "needs live Auth0 credentials");

  await page.goto("/signin");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel(/email/i).fill(user!);
  await page.getByLabel(/password/i).fill(password!);
  await page.getByRole("button", { name: /continue|log in/i }).click();
  await expect(page).toHaveURL(/\/organizations$/);

  await page.goto("/sketch");
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGNgYGD4z0AEAAAmIgEA6UcqTQAAAABJRU5ErkJggg==",
    "base64",
  );
  await page.getByLabel("Image file").setInputFiles({ name: "cat.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Create sketch" }).click();
  await expect(page.getByRole("img", { name: /line drawing/i })).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toBe("sketch.png");

  await page.goto("/auth/logout");
  await page.goto("/signin");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await page.goto("/sketch");
  await expect(page.getByRole("img", { name: /line drawing/i })).toHaveCount(0);
});
