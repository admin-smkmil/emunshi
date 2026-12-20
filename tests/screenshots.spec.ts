import path from "node:path";

import { expect, test } from "@playwright/test";

import { installTauriMock } from "./helpers/tauriMock";

const capture = process.env.CAPTURE_SCREENSHOTS === "1";
const root = process.cwd();
const outlet = (...parts: string[]) => path.join(root, "assets", "screenshots", ...parts);

test.describe("documentation screenshots", () => {
  test.skip(!capture, "set CAPTURE_SCREENSHOTS=1 to regenerate README screenshots");

  test("capture startup splash and every desktop hub page", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(installTauriMock, {
      online: true,
      autoOpenWorkspace: false,
      checkUpdatesOnStart: false,
    });
    await page.goto("/");
    await page.locator(".splash").waitFor();
    await page.waitForTimeout(260);
    await page.screenshot({ path: outlet("startup.png") });

    await page.locator(".splash").waitFor({ state: "detached", timeout: 7_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(450);
    await page.screenshot({ path: outlet("hub-overview.png") });

    await page.getByRole("button", { name: "Diagnostics", exact: true }).click();
    await expect(page.getByText("Connection healthy", { exact: true })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: outlet("hub-diagnostics.png") });

    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: outlet("hub-settings.png") });

    await page.getByRole("button", { name: "About", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "e-Munshi Desktop" })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: outlet("hub-about.png") });

    await page.getByRole("button", { name: "Overview", exact: true }).click();
    await page.setViewportSize({ width: 1024, height: 720 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: outlet("hub-overview-1024.png") });
  });
});
