import { test, expect } from "@playwright/test";
import { loginAndNavigate } from "./helpers";

test.describe("Dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await loginAndNavigate(page, "/");
  });

  test("shows stat cards", async ({ page }) => {
    await expect(page.locator("text=Documents").first()).toBeVisible();
    await expect(page.locator("text=Chiffre finalisé").first()).toBeVisible();
    await expect(page.locator("text=Créés ce mois").first()).toBeVisible();
    await expect(page.locator("text=Bons de livraison").first()).toBeVisible();
  });

  test("shows quick action buttons based on role", async ({ page }) => {
    // The app shell loads the session asynchronously (skeleton first), and
    // isVisible() does not wait — poll until a role-gated link appears.
    await expect
      .poll(
        async () => {
          for (const href of ["/proforma", "/definitive", "/bl"]) {
            if (await page.locator(`a[href="${href}"]`).first().isVisible().catch(() => false)) return true;
          }
          return false;
        },
        { timeout: 15_000 }
      )
      .toBe(true);
  });

  test("navigates to proforma editor", async ({ page }) => {
    const link = page.locator('a[href="/proforma"]').first();
    if (await link.isVisible().catch(() => false)) {
      await link.click();
      await page.waitForURL("**/proforma*", { timeout: 10_000 });
      expect(page.url()).toContain("/proforma");
    }
  });

  test("navigates to documents page", async ({ page }) => {
    const link = page.locator('a[href="/documents"]').first();
    await link.click();
    await page.waitForURL("**/documents", { timeout: 10_000 });
    expect(page.url()).toContain("/documents");
  });

  test("navigation links are present in sidebar", async ({ page }) => {
    await expect(page.locator('a[href="/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/documents"]').first()).toBeVisible();
  });
});
