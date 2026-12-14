import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { loginAndNavigate } from "./helpers";

/**
 * The "Télécharger PDF" button must yield a real file (not the print dialog),
 * so it works the same on a phone and on a desktop.
 */
test.describe("PDF download", () => {
  test("Télécharger PDF produces a valid A4 PDF file", async ({ page }) => {
    // html2canvas + jsPDF are loaded on demand and rasterize at 240 DPI.
    test.setTimeout(90_000);

    await loginAndNavigate(page, "/proforma");
    await page.waitForLoadState("networkidle");

    const downloadBtn = page.getByRole("button", { name: /Télécharger PDF/ });
    await expect(downloadBtn).toBeVisible();

    const downloadPromise = page.waitForEvent("download", { timeout: 60_000 });
    await downloadBtn.click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/\.pdf$/);

    const filePath = await download.path();
    const bytes = readFileSync(filePath);
    expect(bytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");

    const body = bytes.toString("latin1");
    const pages = body.match(/\/Type\s*\/Page[^s]/g) ?? [];
    expect(pages.length).toBeGreaterThanOrEqual(1);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});
