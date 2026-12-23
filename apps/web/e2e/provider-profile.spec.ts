import { expect, test } from "@playwright/test";

test("the provider profile without a session lands on Sign in", async ({ page }) => {
  await page.goto("/provider/profile");
  await expect(page).toHaveURL(/\/signin$/);
});

// The full path needs the API with a migrated database and a signed-in provider whose profile
// row exists. Save that session with `playwright codegen --save-storage` and point
// E2E_PROVIDER_STATE at the file; without it these tests are skipped.
test.describe("signed-in provider", () => {
  test.skip(!process.env.E2E_PROVIDER_STATE, "E2E_PROVIDER_STATE is not set");
  test.use({ storageState: process.env.E2E_PROVIDER_STATE });

  test("adds, validates and removes a service and a postcode", async ({ page }) => {
    await page.goto("/provider/profile");
    await expect(page.getByRole("heading", { name: "My provider profile" })).toBeVisible();

    await page.getByRole("button", { name: "Add a service" }).first().click();
    await page.getByLabel("Service name").fill("E2E carpet clean");
    await page.getByLabel(/Fixed price/).fill("89.50");
    await page.getByRole("button", { name: "Save service" }).click();
    await expect(page.getByText("E2E carpet clean")).toBeVisible();
    await expect(page.getByText("$89.50")).toBeVisible();
    await expect(page.getByText("Awaiting approval").first()).toBeVisible();

    const invalid: [string, string][] = [
      ["0", "The price must be more than $0."],
      ["-5", "The price must be more than $0."],
      ["abc", "Enter the price in numbers only, like 90 or 89.50."],
      ["89.505", "Use up to two decimal places, like 89.50."],
    ];
    await page.getByRole("button", { name: "Add a service" }).first().click();
    await page.getByLabel("Service name").fill("E2E rejected");
    for (const [price, message] of invalid) {
      await page.getByLabel(/Fixed price/).fill(price);
      await page.getByRole("button", { name: "Save service" }).click();
      await expect(page.getByRole("dialog").getByText(message)).toBeVisible();
    }
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.getByLabel("Add a postcode").fill("2999");
    await page.getByRole("button", { name: "Add postcode" }).click();
    await expect(page.getByRole("button", { name: "Remove postcode 2999" })).toBeVisible();

    await page.getByRole("button", { name: "Remove E2E carpet clean" }).click();
    await page.getByRole("button", { name: "Remove service" }).click();
    await expect(page.getByText("E2E carpet clean")).toHaveCount(0);

    await page.getByRole("button", { name: "Remove postcode 2999" }).click();
    await page.getByRole("button", { name: "Remove postcode" }).click();
    await expect(page.getByRole("button", { name: "Remove postcode 2999" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "My provider profile" })).toBeVisible();
  });
});
