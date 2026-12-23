import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import App from "../App";
import type {
  ConnectionReport,
  DesktopInfo,
  DesktopSettings,
  DiagnosticReport,
} from "../lib/types";

const mocks = vi.hoisted(() => ({
  desktop: {
    getInfo: vi.fn(),
    getSettings: vi.fn(),
    saveSettings: vi.fn(),
    checkConnection: vi.fn(),
    runDiagnostics: vi.fn(),
    openWorkspace: vi.fn(),
    clearWorkspaceSession: vi.fn(),
    openExternalLink: vi.fn(),
    onEvent: vi.fn(),
  },
  openConfiguredLink: vi.fn(),
}));

const updaterMocks = vi.hoisted(() => ({
  checkForUpdate: vi.fn(),
  downloadAndInstallUpdate: vi.fn(),
}));

const notificationMocks = vi.hoisted(() => ({
  notifyUpdateAvailable: vi.fn(),
}));

const eventHandlers = vi.hoisted(
  () => new Map<string, (payload: unknown) => void>(),
);

vi.mock("../lib/desktop", () => ({
  desktop: mocks.desktop,
  openConfiguredLink: mocks.openConfiguredLink,
}));
vi.mock("../lib/updater", () => updaterMocks);
vi.mock("../lib/notifications", () => notificationMocks);

const info: DesktopInfo = {
  appVersion: "1.0.3",
  tauriVersion: "2.13.1",
  os: "Windows",
  arch: "x64",
  webviewVersion: "143.0.3650.0",
  workspaceOrigin: "https://emunshi.great-site.net",
  buildProfile: "Release build",
  distributionChannel: "direct",
};

const quietSettings: DesktopSettings = {
  autoOpenWorkspace: false,
  checkUpdatesOnStart: false,
  notificationsEnabled: false,
};

const online: ConnectionReport = {
  state: "online",
  reachable: true,
  httpStatus: 200,
  latencyMs: 184,
  checkedAt: "2026-12-20T10:00:00.000Z",
  message: "Connected to e-Munshi over a verified HTTPS connection.",
  challengeDetected: true,
};

const offline: ConnectionReport = {
  state: "offline",
  reachable: false,
  httpStatus: null,
  latencyMs: 0,
  checkedAt: "2026-12-20T10:00:00.000Z",
  message: "Could not reach e-Munshi over a verified HTTPS connection.",
  challengeDetected: false,
};

const diagnosticReport: DiagnosticReport = {
  overall: "passed",
  checkedAt: "2026-12-20T10:00:00.000Z",
  origin: "https://emunshi.great-site.net",
  steps: [
    {
      id: "dns",
      label: "DNS resolution",
      status: "passed",
      latencyMs: 20,
      detail: "Resolved emunshi.great-site.net.",
    },
    {
      id: "tcp",
      label: "TCP connection · port 443",
      status: "passed",
      latencyMs: 30,
      detail: "Connected on port 443.",
    },
    {
      id: "https",
      label: "HTTPS & TLS verification",
      status: "passed",
      latencyMs: 120,
      detail: "HTTPS verified and HTTP 200 received.",
    },
  ],
};

const updateFixture = {
  rid: 7,
  available: true,
  currentVersion: "1.0.3",
  version: "1.1.0",
  date: "2026-12-19T10:00:00.000Z",
  body: "Security and reliability improvements.",
  rawJson: {},
  close: vi.fn().mockResolvedValue(undefined),
} as never;

function prepare(overrides?: {
  settings?: DesktopSettings;
  connection?: ConnectionReport;
  distributionChannel?: "direct" | "store";
}) {
  mocks.desktop.getInfo.mockResolvedValue({
    ...info,
    distributionChannel: overrides?.distributionChannel ?? info.distributionChannel,
  });
  mocks.desktop.getSettings.mockResolvedValue(overrides?.settings ?? quietSettings);
  mocks.desktop.saveSettings.mockImplementation(async (next: DesktopSettings) => next);
  mocks.desktop.checkConnection.mockResolvedValue(overrides?.connection ?? online);
  mocks.desktop.runDiagnostics.mockResolvedValue(diagnosticReport);
  mocks.desktop.openWorkspace.mockResolvedValue(undefined);
  mocks.desktop.clearWorkspaceSession.mockResolvedValue(undefined);
  mocks.desktop.openExternalLink.mockResolvedValue(undefined);
  mocks.desktop.onEvent.mockImplementation(
    async (event: string, handler: (payload: unknown) => void) => {
      eventHandlers.set(event, handler);
      return () => {
        eventHandlers.delete(event);
      };
    },
  );
  mocks.openConfiguredLink.mockResolvedValue(undefined);
  updaterMocks.checkForUpdate.mockResolvedValue(null);
  updaterMocks.downloadAndInstallUpdate.mockResolvedValue(undefined);
  notificationMocks.notifyUpdateAvailable.mockResolvedValue(true);
}

async function waitForOverview() {
  await waitFor(
    () => {
      expect(document.querySelector(".splash")).not.toBeInTheDocument();
    },
    { timeout: 5000 },
  );
  return screen.findByRole(
    "heading",
    { name: /Your school workspace,\s*one click away\./i, level: 1 },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  prepare();
});

describe("e-Munshi Desktop hub", () => {
  it("boots into the connected overview and opens the official workspace", async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitForOverview();
    expect(screen.getAllByText("Connected").length).toBeGreaterThan(0);
    const openButton = screen.getByRole("button", { name: /Open e-Munshi/i });
    expect(openButton).toBeEnabled();

    await user.click(openButton);
    await waitFor(() => expect(mocks.desktop.openWorkspace).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Open", { selector: ".stat-card__value" })).toBeVisible();
  });

  it("disables the workspace action when the production origin is unreachable", async () => {
    prepare({ connection: offline });
    render(<App />);
    await waitForOverview();

    expect(screen.getByRole("button", { name: /Workspace unavailable/i })).toBeDisabled();
    expect(screen.getAllByText("Workspace is out of reach.").length).toBe(1);
  });

  it("shows a user-friendly message when the native window cannot be created", async () => {
    const user = userEvent.setup();
    mocks.desktop.openWorkspace.mockRejectedValue("Workspace window creation failed");
    render(<App />);
    await waitForOverview();

    await user.click(screen.getByRole("button", { name: /Open e-Munshi/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /workspace could not be opened.*Workspace window creation failed/i,
    );
  });

  it("saves settings through the narrow native command", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitForOverview();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    const autoOpen = await screen.findByRole("switch", {
      name: "Open workspace at launch",
    });
    expect(autoOpen).toHaveAttribute("aria-checked", "false");

    await user.click(autoOpen);
    await waitFor(() =>
      expect(mocks.desktop.saveSettings).toHaveBeenCalledWith({
        ...quietSettings,
        autoOpenWorkspace: true,
      }),
    );
    expect(await screen.findByText("Settings saved")).toBeVisible();
  });

  it("runs diagnostics on opening the page and renders each verified step", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitForOverview();

    await user.click(screen.getByRole("button", { name: "Diagnostics" }));
    expect(await screen.findByText("Connection healthy")).toBeVisible();
    expect(mocks.desktop.runDiagnostics).toHaveBeenCalledTimes(1);
    expect(screen.getByText("HTTPS & TLS verification")).toBeVisible();
    expect(screen.getByText(/HTTPS verified and HTTP 200 received/)).toBeVisible();
  });

  it("surfaces a signed update and hands installation to the updater", async () => {
    const user = userEvent.setup();
    prepare({
      settings: {
        autoOpenWorkspace: false,
        checkUpdatesOnStart: true,
        notificationsEnabled: false,
      },
    });
    updaterMocks.checkForUpdate.mockResolvedValue(updateFixture);
    updaterMocks.downloadAndInstallUpdate.mockImplementation(
      () => new Promise<void>(() => undefined),
    );
    render(<App />);
    await waitForOverview();

    await waitFor(() => expect(updaterMocks.checkForUpdate).toHaveBeenCalled());
    const installButton = await screen.findByRole("button", { name: "Install update" });
    expect(installButton.closest(".update-banner")).toHaveTextContent(
      /v1\.1\.0\s+is available/,
    );
    await user.click(installButton);
    await waitFor(() =>
      expect(updaterMocks.downloadAndInstallUpdate).toHaveBeenCalledWith(
        updateFixture,
        expect.any(Function),
      ),
    );
  });

  it("opens external help links through the validated native command", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitForOverview();

    await user.click(screen.getByRole("button", { name: "About" }));
    await user.click(screen.getByRole("button", { name: /Source repository/i }));
    await waitFor(() =>
      expect(mocks.openConfiguredLink).toHaveBeenCalledWith(
        "https://github.com/admin-smkmil/emunshi",
      ),
    );
  });

  it("surfaces a blocked executable download as a sanitised hub notice", async () => {
    render(<App />);
    await waitForOverview();
    await waitFor(() => expect(eventHandlers.has("workspace:download-blocked")).toBe(true));

    eventHandlers.get("workspace:download-blocked")?.("installer.exe");

    const notice = await screen.findByText(
      /Blocked a potentially unsafe download \(installer\.exe\)/,
    );
    expect(notice.closest(".inline-alert--info")).toBeVisible();
  });

  it("keeps Microsoft Store packages on the Store update channel", async () => {
    const user = userEvent.setup();
    prepare({
      distributionChannel: "store",
      settings: { ...quietSettings, checkUpdatesOnStart: true },
    });
    render(<App />);
    await waitForOverview();
    await new Promise((resolve) => window.setTimeout(resolve, 100));

    expect(updaterMocks.checkForUpdate).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    const updateToggle = await screen.findByRole("switch", {
      name: "Check for updates at startup",
    });
    expect(updateToggle).toBeDisabled();
    expect(screen.getByRole("button", { name: "Managed by Microsoft Store" })).toBeDisabled();
    expect(
      screen.getAllByText(/Updates for the Microsoft Store edition are managed by Microsoft Store\./).length,
    ).toBeGreaterThan(0);
  });
});
