export type Page = "overview" | "diagnostics" | "settings" | "about";

export interface DesktopSettings {
  autoOpenWorkspace: boolean;
  checkUpdatesOnStart: boolean;
  notificationsEnabled: boolean;
}

export interface DesktopInfo {
  appVersion: string;
  tauriVersion: string;
  os: string;
  arch: string;
  webviewVersion: string;
  workspaceOrigin: string;
  buildProfile: string;
  distributionChannel: "direct" | "store";
}

export type ConnectionState = "online" | "degraded" | "offline";

export interface ConnectionReport {
  state: ConnectionState;
  reachable: boolean;
  httpStatus: number | null;
  latencyMs: number;
  checkedAt: string;
  message: string;
  challengeDetected: boolean;
}

export type DiagnosticStepStatus = "passed" | "failed" | "skipped";
export type DiagnosticOverall = "passed" | "degraded" | "failed";

export interface DiagnosticStep {
  id: "dns" | "tcp" | "https";
  label: string;
  status: DiagnosticStepStatus;
  latencyMs: number | null;
  detail: string;
}

export interface DiagnosticReport {
  overall: DiagnosticOverall;
  checkedAt: string;
  origin: string;
  steps: DiagnosticStep[];
}

export interface UpdateProgress {
  phase: "downloading" | "installing";
  percent: number | null;
}

export const DEFAULT_SETTINGS: DesktopSettings = {
  autoOpenWorkspace: true,
  checkUpdatesOnStart: true,
  notificationsEnabled: false,
};

export function isPage(value: unknown): value is Page {
  return (
    value === "overview" ||
    value === "diagnostics" ||
    value === "settings" ||
    value === "about"
  );
}

export function connectionLabel(state: ConnectionState | "checking"): string {
  switch (state) {
    case "online":
      return "Connected";
    case "degraded":
      return "Service issue";
    case "offline":
      return "Offline";
    default:
      return "Checking…";
  }
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export function sanitiseErrorMessage(error: unknown): string {
  if (typeof error === "string" && error.trim()) {
    return error.trim().slice(0, 280);
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim().slice(0, 280);
  }
  return "An unexpected error occurred. Please try again.";
}
