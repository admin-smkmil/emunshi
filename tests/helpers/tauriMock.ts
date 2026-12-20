import type { Page } from "@playwright/test";

export interface TauriMockScenario {
  online?: boolean;
  autoOpenWorkspace?: boolean;
  checkUpdatesOnStart?: boolean;
  updateVersion?: string | null;
  distributionChannel?: "direct" | "store";
}

/**
 * Browser-side stand-in for the native IPC bridge, used only by Playwright UI
 * tests of the bundled React hub. The real Tauri binary is validated separately
 * with Rust tests and installer smoke checks.
 *
 * This function is serialised by Playwright: it must remain self-contained.
 */
export function installTauriMock(scenario: TauriMockScenario): void {
  const checkedAt = new Date().toISOString();
  const settings = {
    autoOpenWorkspace: scenario.autoOpenWorkspace ?? false,
    checkUpdatesOnStart: scenario.checkUpdatesOnStart ?? true,
    notificationsEnabled: false,
  };
  const online = scenario.online ?? true;
  const calls: Array<{ cmd: string; args: unknown }> = [];
  const browserWindow = window as typeof window & {
    __TAURI_MOCK__?: { calls: Array<{ cmd: string; args: unknown }>; settings: typeof settings };
    __TAURI_INTERNALS__?: Record<string, unknown>;
    __TAURI_EVENT_PLUGIN_INTERNALS__?: Record<string, unknown>;
  };
  browserWindow.__TAURI_MOCK__ = { calls, settings };

  const callbacks = new Map<number, (...args: unknown[]) => void>();
  let nextCallback = 1;
  let nextEvent = 1;

  browserWindow.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
    unregisterListener: () => undefined,
  };

  browserWindow.__TAURI_INTERNALS__ = {
    transformCallback(callback: (...args: unknown[]) => void, once = false) {
      const id = nextCallback++;
      callbacks.set(id, (...args: unknown[]) => {
        callback(...args);
        if (once) {
          callbacks.delete(id);
        }
      });
      return id;
    },
    unregisterCallback(id: number) {
      callbacks.delete(id);
    },
    async invoke(command: string, args: Record<string, unknown> = {}) {
      calls.push({ cmd: command, args });

      if (command === "plugin:event|listen") {
        return nextEvent++;
      }
      if (command === "plugin:event|unlisten") {
        return null;
      }
      if (command === "plugin:updater|check") {
        if (!scenario.updateVersion) {
          return null;
        }
        return {
          rid: 1,
          currentVersion: "1.0.1",
          version: scenario.updateVersion,
          date: checkedAt,
          body: "Security and reliability improvements for the desktop workspace.",
          rawJson: {},
        };
      }
      if (command === "plugin:resources|close") {
        return null;
      }
      if (command === "get_desktop_info") {
        return {
          appVersion: "1.0.1",
          tauriVersion: "2.13.1",
          os: "Windows",
          arch: "x64",
          webviewVersion: "143.0.3650.0",
          workspaceOrigin: "https://emunshi.great-site.net",
          buildProfile: "Release build",
          distributionChannel: scenario.distributionChannel ?? "direct",
        };
      }
      if (command === "get_settings") {
        return settings;
      }
      if (command === "save_settings") {
        Object.assign(settings, args.settings);
        return settings;
      }
      if (command === "check_connection") {
        return {
          state: online ? "online" : "offline",
          reachable: online,
          httpStatus: online ? 200 : null,
          latencyMs: online ? 184 : 0,
          checkedAt,
          message: online
            ? "Connected. InfinityFree's browser check completes inside the workspace window."
            : "Could not reach e-Munshi over a verified HTTPS connection.",
          challengeDetected: online,
        };
      }
      if (command === "run_diagnostics") {
        return {
          overall: online ? "passed" : "failed",
          checkedAt,
          origin: "https://emunshi.great-site.net",
          steps: [
            {
              id: "dns",
              label: "DNS resolution",
              status: online ? "passed" : "failed",
              latencyMs: 22,
              detail: online
                ? "Resolved emunshi.great-site.net to 2 addresses."
                : "The production hostname could not be resolved.",
            },
            {
              id: "tcp",
              label: "TCP connection · port 443",
              status: online ? "passed" : "skipped",
              latencyMs: online ? 31 : null,
              detail: online
                ? "Connected to the production edge on port 443."
                : "Skipped because DNS did not return an address.",
            },
            {
              id: "https",
              label: "HTTPS & TLS verification",
              status: online ? "passed" : "skipped",
              latencyMs: online ? 131 : null,
              detail: online
                ? "HTTPS verified. HTTP 200 returned the InfinityFree browser-verification challenge, which the workspace WebView completes."
                : "Skipped because the TCP connection was not established.",
            },
          ],
        };
      }
      if (command === "open_workspace" || command === "clear_workspace_session") {
        return null;
      }
      if (command === "open_external_link") {
        return null;
      }
      return null;
    },
  };
}

export async function openHub(page: Page, scenario: TauriMockScenario = {}): Promise<void> {
  await page.addInitScript(installTauriMock, scenario);
  await page.goto("/");
  await page.getByRole("heading", { level: 1, name: /one click away/i }).waitFor();
  await page.locator(".splash").waitFor({ state: "detached", timeout: 7_000 });
}
