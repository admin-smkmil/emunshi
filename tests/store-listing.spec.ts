import path from "node:path";

import { expect, test } from "@playwright/test";

import { installTauriMock } from "./helpers/tauriMock";

const capture = process.env.CAPTURE_STORE_SCREENSHOTS === "1";
const root = process.cwd();
const outlet = (...parts: string[]) => path.join(root, "store-listing", "assets", "screenshots", ...parts);

test.describe("Microsoft Store listing screenshots", () => {
  test.skip(!capture, "set CAPTURE_STORE_SCREENSHOTS=1 to regenerate Store listing screenshots");

  test("capture Store listing views at 1366x768", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.addInitScript(installTauriMock, {
      online: true,
      autoOpenWorkspace: false,
      checkUpdatesOnStart: false,
      distributionChannel: "store" as const,
    });
    await page.goto("/");
    await page.locator(".splash").waitFor({ state: "detached", timeout: 7_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(450);
    await page.screenshot({ path: outlet("01-overview.png") });

    await page.getByRole("button", { name: "Diagnostics", exact: true }).click();
    await expect(page.getByText("Connection healthy", { exact: true })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: outlet("02-diagnostics.png") });

    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: outlet("03-settings.png") });

    await page.getByRole("button", { name: "About", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "e-Munshi Desktop" })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: outlet("04-about.png") });
  });
});
