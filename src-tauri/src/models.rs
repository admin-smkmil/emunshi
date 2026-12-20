use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default, rename_all = "camelCase")]
pub struct DesktopSettings {
    pub auto_open_workspace: bool,
    pub check_updates_on_start: bool,
    pub notifications_enabled: bool,
}

impl Default for DesktopSettings {
    fn default() -> Self {
        Self {
            auto_open_workspace: true,
            check_updates_on_start: true,
            notifications_enabled: false,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopInfo {
    pub app_version: String,
    pub tauri_version: String,
    pub os: String,
    pub arch: String,
    pub webview_version: String,
    pub workspace_origin: String,
    pub build_profile: String,
    pub distribution_channel: String,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ConnectionState {
    Online,
    Degraded,
    Offline,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionReport {
    pub state: ConnectionState,
    pub reachable: bool,
    pub http_status: Option<u16>,
    pub latency_ms: u64,
    pub checked_at: String,
    pub message: String,
    pub challenge_detected: bool,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum DiagnosticStepStatus {
    Passed,
    Failed,
    Skipped,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum DiagnosticOverall {
    Passed,
    Degraded,
    Failed,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticStep {
    pub id: String,
    pub label: String,
    pub status: DiagnosticStepStatus,
    pub latency_ms: Option<u64>,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticReport {
    pub overall: DiagnosticOverall,
    pub checked_at: String,
    pub origin: String,
    pub steps: Vec<DiagnosticStep>,
}
