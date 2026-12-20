import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

import type {
  ConnectionReport,
  DesktopInfo,
  DesktopSettings,
  DiagnosticReport,
} from "./types";

export type DesktopEvent =
  | "desktop:navigate"
  | "workspace:closed"
  | "updates:check"
  | "workspace:download-blocked";

/**
 * Narrow, typed boundary around native commands. No command accepts a
 * user-supplied origin; the Rust layer owns the production URL and allowlists.
 */
export const desktop = {
  getInfo(): Promise<DesktopInfo> {
    return invoke<DesktopInfo>("get_desktop_info");
  },
  getSettings(): Promise<DesktopSettings> {
    return invoke<DesktopSettings>("get_settings");
  },
  saveSettings(settings: DesktopSettings): Promise<DesktopSettings> {
    return invoke<DesktopSettings>("save_settings", { settings });
  },
  checkConnection(): Promise<ConnectionReport> {
    return invoke<ConnectionReport>("check_connection");
  },
  runDiagnostics(): Promise<DiagnosticReport> {
    return invoke<DiagnosticReport>("run_diagnostics");
  },
  openWorkspace(): Promise<void> {
    return invoke<void>("open_workspace");
  },
  clearWorkspaceSession(): Promise<void> {
    return invoke<void>("clear_workspace_session");
  },
  openExternalLink(url: string): Promise<void> {
    return invoke<void>("open_external_link", { url });
  },
  onEvent<T>(event: DesktopEvent, handler: (payload: T) => void): Promise<UnlistenFn> {
    return listen<T>(event, (message) => handler(message.payload));
  },
};

export function openConfiguredLink(url: string): Promise<void> {
  return desktop.openExternalLink(url);
}
