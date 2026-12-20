import { expect, test } from "@playwright/test";

import { openHub } from "./helpers/tauriMock";

test.describe("e-Munshi Desktop hub UI", () => {
  test("boots into a connected overview and opens the native workspace command", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await openHub(page, { online: true });

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Your school workspace",
    );
    await expect(page.locator(".hero-card .status-badge")).toContainText("Connected");
    await page.getByRole("button", { name: "Open e-Munshi", exact: true }).click();

    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __TAURI_MOCK__: { calls: Array<{ cmd: string }> } })
              .__TAURI_MOCK__.calls.filter((entry) => entry.cmd === "open_workspace").length,
        ),
      )
      .toBe(1);
    await expect(page.locator(".stat-card__value").filter({ hasText: "Open" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("offline state disables workspace access and explains why", async ({ page }) => {
    await openHub(page, { online: false });
    await expect(page.getByRole("heading", { name: "Workspace is out of reach." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Workspace unavailable" })).toBeDisabled();
    await expect(page.locator(".hero-card .status-badge")).toContainText("Offline");
    await expect(
      page.getByRole("button", { name: "Check connection", exact: true }),
    ).toBeEnabled();
  });

  test("settings persist, diagnostics run, and navigation remains keyboard-accessible", async ({
    page,
  }) => {
    await openHub(page, { online: true });
    await page.getByRole("button", { name: "Settings" }).click();
    const autoOpen = page.getByRole("switch", { name: "Open workspace at launch" });
    await expect(autoOpen).toHaveAttribute("aria-checked", "false");
    await autoOpen.click();
    await expect(page.getByText("Settings saved")).toBeVisible();
    await expect(autoOpen).toHaveAttribute("aria-checked", "true");

    await page.getByRole("button", { name: "Diagnostics" }).click();
    await expect(page.getByText("Connection healthy", { exact: true })).toBeVisible();
    await expect(page.getByText("HTTPS & TLS verification")).toBeVisible();
    await expect(page.getByText("HTTPS verified. HTTP 200", { exact: false })).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toBeVisible();
  });

  test("shows an update banner and routes external help through the native allowlist", async ({
    page,
  }) => {
    await openHub(page, { online: true, updateVersion: "1.1.0" });
    const installButton = page.getByRole("button", { name: "Install update" });
    await expect(installButton).toBeVisible();
    await expect(page.locator(".update-banner")).toContainText("v1.1.0");

    await page.getByRole("button", { name: "About" }).click();
    await page.getByRole("button", { name: /Source repository/i }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __TAURI_MOCK__: { calls: Array<{ cmd: string; args: { url?: string } }> } })
              .__TAURI_MOCK__.calls.some(
                (entry) =>
                  entry.cmd === "open_external_link" &&
                  entry.args.url === "https://github.com/admin-smkmil/emunshi",
              ),
        ),
      )
      .toBe(true);
  });

  test("every visible button has an accessible name", async ({ page }) => {
    await openHub(page, { online: true });
    for (const label of ["Overview", "Diagnostics", "Settings", "About"]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      const unnamed = await page.locator("button").evaluateAll((buttons) =>
        buttons
          .filter((button) => {
            const aria = button.getAttribute("aria-label");
            const labelledBy = button.getAttribute("aria-labelledby");
            const text = (button.textContent ?? "").trim();
            return !aria && !labelledBy && !text;
          })
          .map((button) => button.outerHTML.slice(0, 120)),
      );
      expect(unnamed).toEqual([]);
    }
  });

  test("reflows without horizontal overflow at supported desktop sizes", async ({
    page,
  }) => {
    await openHub(page, { online: true });
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 1024, height: 720 },
      { width: 940, height: 640 },
    ]) {
      await page.setViewportSize(viewport);
      const metrics = await page.evaluate(() => ({
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        bodyWidth: document.body.scrollWidth,
      }));
      expect(
        Math.max(metrics.documentWidth, metrics.bodyWidth),
        `overflow at ${viewport.width}x${viewport.height}`,
      ).toBeLessThanOrEqual(metrics.viewportWidth);
    }
  });
});
