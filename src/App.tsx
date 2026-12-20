import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UnlistenFn } from "@tauri-apps/api/event";

import { Icon } from "./components/Icon";
import { Sidebar } from "./components/Sidebar";
import { Splash } from "./components/Splash";
import { StatusBadge } from "./components/StatusBadge";
import { UpdateBanner } from "./components/UpdateBanner";
import { desktop, openConfiguredLink } from "./lib/desktop";
import { notifyUpdateAvailable } from "./lib/notifications";
import {
  DEFAULT_SETTINGS,
  isPage,
  sanitiseErrorMessage,
  type ConnectionReport,
  type DesktopInfo,
  type DesktopSettings,
  type DiagnosticReport,
  type Page,
  type UpdateProgress,
} from "./lib/types";
import {
  checkForUpdate,
  downloadAndInstallUpdate,
  type Update,
} from "./lib/updater";
import { AboutPage } from "./pages/AboutPage";
import { DiagnosticsPage } from "./pages/DiagnosticsPage";
import { OverviewPage } from "./pages/OverviewPage";
import { SettingsPage } from "./pages/SettingsPage";

const FALLBACK_INFO: DesktopInfo = {
  appVersion: "1.0.1",
  tauriVersion: "Unavailable",
  os: "Windows",
  arch: "x64",
  webviewVersion: "Unavailable",
  workspaceOrigin: "https://emunshi.great-site.net",
  buildProfile: "Installed build",
  distributionChannel: "direct",
};

const PAGE_META: Record<Page, { label: string; crumb: string }> = {
  overview: { label: "Overview", crumb: "Workspace hub" },
  diagnostics: { label: "Diagnostics", crumb: "Connection check" },
  settings: { label: "Settings", crumb: "Desktop preferences" },
  about: { label: "About", crumb: "Application information" },
};

interface Notice {
  tone: "error" | "info";
  message: string;
}

interface UpdateCheckMessage {
  tone: "success" | "error";
  text: string;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function offlineReport(message: string): ConnectionReport {
  return {
    state: "offline",
    reachable: false,
    httpStatus: null,
    latencyMs: 0,
    checkedAt: new Date().toISOString(),
    message,
    challengeDetected: false,
  };
}

export default function App() {
  const [page, setPage] = useState<Page>("overview");
  const [info, setInfo] = useState<DesktopInfo>(FALLBACK_INFO);
  const [settings, setSettings] = useState<DesktopSettings>(DEFAULT_SETTINGS);
  const [connection, setConnection] = useState<ConnectionReport | null>(null);
  const [checking, setChecking] = useState(true);
  const [diagnostic, setDiagnostic] = useState<DiagnosticReport | null>(null);
  const [diagnosticRunning, setDiagnosticRunning] = useState(false);
  const [diagnosticError, setDiagnosticError] = useState<string | null>(null);
  const [update, setUpdate] = useState<Update | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateCheckMessage, setUpdateCheckMessage] =
    useState<UpdateCheckMessage | null>(null);
  const [installing, setInstalling] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<UpdateProgress | null>(null);
  const [updateInstallError, setUpdateInstallError] = useState<string | null>(null);
  const [splashVisible, setSplashVisible] = useState(true);
  const [splashLeaving, setSplashLeaving] = useState(false);
  const [splashMessage, setSplashMessage] = useState("Starting e-Munshi Desktop…");
  const [booted, setBooted] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const settingsRef = useRef(settings);
  const infoRef = useRef<DesktopInfo>(FALLBACK_INFO);
  const updateRef = useRef<Update | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    infoRef.current = info;
  }, [info]);

  const showNotice = useCallback((next: Notice) => {
    setNotice(next);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    if (next.tone === "info") {
      noticeTimerRef.current = window.setTimeout(() => setNotice(null), 4500);
    }
  }, []);

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      if (updateRef.current) {
        void updateRef.current.close().catch(() => undefined);
      }
    },
    [],
  );

  const checkConnection = useCallback(async (silent = false) => {
    if (!silent) {
      setChecking(true);
    }
    try {
      const report = await desktop.checkConnection();
      setConnection(report);
    } catch (error) {
      setConnection(
        offlineReport(
          `The connection check could not complete. ${sanitiseErrorMessage(error)}`,
        ),
      );
    } finally {
      setChecking(false);
    }
  }, []);

  const runUpdateCheck = useCallback(async (silent: boolean, notify: boolean) => {
    if (infoRef.current.distributionChannel === "store") {
      setUpdateChecking(false);
      if (!silent) {
        setUpdateCheckMessage({
          tone: "success",
          text: "Updates for the Microsoft Store edition are managed by Microsoft Store.",
        });
      }
      return;
    }
    setUpdateChecking(true);
    if (!silent) {
      setUpdateCheckMessage(null);
    }
    try {
      const found = await checkForUpdate();
      if (found) {
        if (updateRef.current && updateRef.current.rid !== found.rid) {
          void updateRef.current.close().catch(() => undefined);
        }
        updateRef.current = found;
        setUpdate(found);
        setUpdateDismissed(false);
        setUpdateInstallError(null);
        if (!silent) {
          setUpdateCheckMessage({
            tone: "success",
            text: `Version ${found.version} is available. Use the update banner to install it.`,
          });
        }
        if (notify) {
          void notifyUpdateAvailable(found.version);
        }
      } else if (!silent) {
        setUpdateCheckMessage({
          tone: "success",
          text: "e-Munshi Desktop is up to date.",
        });
      }
    } catch (error) {
      if (!silent) {
        setUpdateCheckMessage({
          tone: "error",
          text: `Could not check for updates. ${sanitiseErrorMessage(error)}`,
        });
      }
    } finally {
      setUpdateChecking(false);
    }
  }, []);

  // Initial boot: native metadata, saved preferences, and a live connection check.
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const startedAt = Date.now();
      setSplashMessage("Checking your secure connection…");
      const [infoResult, settingsResult, connectionResult] = await Promise.allSettled([
        desktop.getInfo(),
        desktop.getSettings(),
        desktop.checkConnection(),
      ]);
      if (cancelled) {
        return;
      }

      const loadedSettings =
        settingsResult.status === "fulfilled" ? settingsResult.value : DEFAULT_SETTINGS;

      if (infoResult.status === "fulfilled") {
        setInfo(infoResult.value);
        infoRef.current = infoResult.value;
      } else {
        showNotice({
          tone: "error",
          message: `Desktop metadata could not be read. ${sanitiseErrorMessage(infoResult.reason)}`,
        });
      }
      setSettings(loadedSettings);

      let reachable = false;
      if (connectionResult.status === "fulfilled") {
        setConnection(connectionResult.value);
        reachable = connectionResult.value.reachable;
      } else {
        setConnection(
          offlineReport(
            `The secure connection check failed. ${sanitiseErrorMessage(connectionResult.reason)}`,
          ),
        );
      }
      setChecking(false);

      const remainingSplash = Math.max(0, 900 - (Date.now() - startedAt));
      await delay(remainingSplash);
      if (cancelled) {
        return;
      }

      setSplashMessage("Preparing your workspace…");
      setBooted(true);
      setSplashLeaving(true);

      if (loadedSettings.autoOpenWorkspace && reachable) {
        setSplashMessage("Opening the e-Munshi workspace…");
        setOpening(true);
        try {
          await desktop.openWorkspace();
          if (!cancelled) {
            setWorkspaceOpen(true);
          }
        } catch (error) {
          if (!cancelled) {
            showNotice({
              tone: "error",
              message: `The workspace could not be opened. ${sanitiseErrorMessage(error)}`,
            });
          }
        } finally {
          if (!cancelled) {
            setOpening(false);
          }
        }
      }

      await delay(360);
      if (!cancelled) {
        setSplashVisible(false);
      }
      if (!cancelled && loadedSettings.checkUpdatesOnStart) {
        void runUpdateCheck(true, loadedSettings.notificationsEnabled);
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [runUpdateCheck, showNotice]);

  // Register native-menu events. A browser-only preview has no Tauri event bridge,
  // so registration failures are intentionally non-fatal.
  useEffect(() => {
    let disposed = false;
    const cleanups: UnlistenFn[] = [];

    async function register() {
      try {
        const offNavigate = await desktop.onEvent<Page>("desktop:navigate", (target) => {
          if (isPage(target)) {
            setPage(target);
          }
        });
        if (disposed) {
          offNavigate();
          return;
        }
        cleanups.push(offNavigate);

        const offWorkspace = await desktop.onEvent<null>("workspace:closed", () => {
          setWorkspaceOpen(false);
        });
        if (disposed) {
          offWorkspace();
          return;
        }
        cleanups.push(offWorkspace);

        const offUpdates = await desktop.onEvent<null>("updates:check", () => {
          void runUpdateCheck(false, settingsRef.current.notificationsEnabled);
        });
        if (disposed) {
          offUpdates();
          return;
        }
        cleanups.push(offUpdates);

        const offBlockedDownload = await desktop.onEvent<string>(
          "workspace:download-blocked",
          (fileName) => {
            const safeName =
              typeof fileName === "string" && fileName.trim()
                ? fileName.trim().slice(0, 80)
                : "download";
            showNotice({
              tone: "info",
              message: `Blocked a potentially unsafe download (${safeName}). Executable and script files are not allowed in the workspace; use e-Munshi's document workflow for approved files.`,
            });
          },
        );
        if (disposed) {
          offBlockedDownload();
          return;
        }
        cleanups.push(offBlockedDownload);
      } catch {
        // Browser-only UI previews do not expose the native event bridge.
      }
    }

    void register();
    return () => {
      disposed = true;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [runUpdateCheck, showNotice]);

  // Keep connectivity fresh while the hub is open, and react to OS network changes.
  useEffect(() => {
    if (!booted) {
      return;
    }
    const interval = window.setInterval(() => {
      void checkConnection(true);
    }, 45_000);
    const handleOffline = () => {
      setConnection((current) =>
        current
          ? {
              ...current,
              state: "offline",
              reachable: false,
              checkedAt: new Date().toISOString(),
              message: "This device appears to be offline. Reconnect to continue.",
            }
          : offlineReport("This device appears to be offline. Reconnect to continue."),
      );
    };
    const handleOnline = () => {
      void checkConnection(true);
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [booted, checkConnection]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);

  const handleNavigate = useCallback((next: Page) => {
    setPage(next);
  }, []);

  const handleOpenWorkspace = useCallback(async () => {
    setOpening(true);
    try {
      await desktop.openWorkspace();
      setWorkspaceOpen(true);
    } catch (error) {
      showNotice({
        tone: "error",
        message: `The workspace could not be opened. ${sanitiseErrorMessage(error)}`,
      });
    } finally {
      setOpening(false);
    }
  }, [showNotice]);

  const handleUpdateSettings = useCallback(
    async (patch: Partial<DesktopSettings>) => {
      const previous = settingsRef.current;
      const next = { ...previous, ...patch };
      setSettings(next);
      setSaving(true);
      setSaveError(null);
      try {
        const saved = await desktop.saveSettings(next);
        setSettings(saved);
        setSavedAt(Date.now());
      } catch (error) {
        setSettings(previous);
        setSaveError(
          `Your preference was not saved. ${sanitiseErrorMessage(error)}`,
        );
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const handleClearSession = useCallback(async () => {
    setClearing(true);
    setSessionMessage(null);
    setSaveError(null);
    try {
      await desktop.clearWorkspaceSession();
      setWorkspaceOpen(false);
      setSessionMessage("Local e-Munshi session data was cleared on this PC.");
    } catch (error) {
      setSaveError(
        `Local session data could not be cleared. ${sanitiseErrorMessage(error)}`,
      );
    } finally {
      setClearing(false);
    }
  }, []);

  const handleRunDiagnostics = useCallback(async () => {
    setDiagnosticRunning(true);
    setDiagnosticError(null);
    try {
      const report = await desktop.runDiagnostics();
      setDiagnostic(report);
    } catch (error) {
      setDiagnosticError(
        `The diagnostic could not be completed. ${sanitiseErrorMessage(error)}`,
      );
    } finally {
      setDiagnosticRunning(false);
    }
  }, []);

  const handleOpenLink = useCallback(
    async (url: string) => {
      try {
        await openConfiguredLink(url);
      } catch (error) {
        showNotice({
          tone: "error",
          message: `The link could not be opened. ${sanitiseErrorMessage(error)}`,
        });
      }
    },
    [showNotice],
  );

  const handleCheckUpdates = useCallback(() => {
    void runUpdateCheck(false, settingsRef.current.notificationsEnabled);
  }, [runUpdateCheck]);

  const handleInstallUpdate = useCallback(async () => {
    if (!updateRef.current || installing) {
      return;
    }
    setInstalling(true);
    setUpdateInstallError(null);
    setUpdateProgress(null);
    try {
      await downloadAndInstallUpdate(updateRef.current, setUpdateProgress);
      // On Windows the signed installer restarts the application. Reaching this
      // point without a restart means the installer did not take over.
      setInstalling(false);
    } catch (error) {
      setInstalling(false);
      setUpdateInstallError(
        `The update was not installed. ${sanitiseErrorMessage(error)}`,
      );
    }
  }, [installing]);

  const checkingState = checking && !connection ? "checking" : (connection?.state ?? "offline");
  const pageMeta = PAGE_META[page];
  const showUpdateBanner = Boolean(update && !updateDismissed);
  const storeManagedUpdates = info.distributionChannel === "store";
  const connectionStateForBadge = useMemo(
    () => checkingState,
    [checkingState],
  );

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Sidebar page={page} version={info.appVersion} onNavigate={handleNavigate} />

      <div className="workspace-column">
        <header className="topbar">
          <div className="topbar__crumbs">
            <span className="topbar__root">e-Munshi Desktop</span>
            <Icon name="chevronRight" size={14} />
            <span className="topbar__current">{pageMeta.crumb}</span>
          </div>
          <div className="topbar__tools">
            <span className="topbar__secure">
              <Icon name="lock" size={14} />
              HTTPS only
            </span>
            <StatusBadge
              onClick={() => void checkConnection(false)}
              state={connectionStateForBadge}
            />
          </div>
        </header>

        <div className="content-scroll" id="main-content" ref={scrollRef}>
          <div className="content">
            {notice && (
              <div
                className={`inline-alert inline-alert--${notice.tone}`}
                role={notice.tone === "error" ? "alert" : "status"}
              >
                <Icon name={notice.tone === "error" ? "alert" : "check"} size={18} />
                <p>{notice.message}</p>
                <button
                  aria-label="Dismiss message"
                  className="inline-alert__close"
                  onClick={() => setNotice(null)}
                  type="button"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            )}

            {showUpdateBanner && update && (
              <UpdateBanner
                error={updateInstallError}
                installing={installing}
                onDismiss={() => setUpdateDismissed(true)}
                onInstall={() => void handleInstallUpdate()}
                progress={updateProgress}
                update={update}
              />
            )}

            <div className="page-stage" key={page}>
              {page === "overview" && (
                <OverviewPage
                  checking={checking}
                  connection={connection}
                  info={info}
                  onCheckConnection={() => void checkConnection(false)}
                  onNavigate={handleNavigate}
                  onOpenWorkspace={() => void handleOpenWorkspace()}
                  opening={opening}
                  updateAvailable={update?.version ?? null}
                  workspaceOpen={workspaceOpen}
                />
              )}
              {page === "diagnostics" && (
                <DiagnosticsPage
                  error={diagnosticError}
                  info={info}
                  onRun={() => void handleRunDiagnostics()}
                  report={diagnostic}
                  running={diagnosticRunning}
                />
              )}
              {page === "settings" && (
                <SettingsPage
                  clearing={clearing}
                  onCheckUpdates={handleCheckUpdates}
                  onClearSession={handleClearSession}
                  onOpenLink={(url) => void handleOpenLink(url)}
                  onUpdateSettings={handleUpdateSettings}
                  saveError={saveError}
                  savedAt={savedAt}
                  saving={saving}
                  sessionMessage={sessionMessage}
                  settings={settings}
                  storeManagedUpdates={storeManagedUpdates}
                  updateCheckMessage={updateCheckMessage}
                  updateChecking={updateChecking}
                />
              )}
              {page === "about" && (
                <AboutPage info={info} onOpenLink={(url) => void handleOpenLink(url)} />
              )}
            </div>
          </div>

          <footer className="content-footer">
            <span>
              e-Munshi Desktop {info.appVersion} · GYTech | Digital Services Solutions
            </span>
            <span className="content-footer__right">
              <span>{pageMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span>School-managed workspace</span>
            </span>
          </footer>
        </div>
      </div>

      {splashVisible && <Splash leaving={splashLeaving} message={splashMessage} />}
    </div>
  );
}
