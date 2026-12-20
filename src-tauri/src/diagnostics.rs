//! Read-only connectivity checks against the compiled production origin.
//!
//! The HTTP request uses rustls with the platform-independent webpki trust
//! roots, so certificate verification cannot be disabled by configuration.
//! No cookies, tokens, account identifiers or user data are sent.

use std::net::SocketAddr;
use std::time::{Duration, Instant};

use chrono::{SecondsFormat, Utc};
use reqwest::redirect::Policy;
use reqwest::Client;
use tokio::net::{lookup_host, TcpStream};
use tokio::time::timeout;
use url::Url;

use crate::models::{
    ConnectionReport, ConnectionState, DiagnosticOverall, DiagnosticReport, DiagnosticStep,
    DiagnosticStepStatus,
};
use crate::policy::{PRODUCTION_HOST, PRODUCTION_ORIGIN};

const CHALLENGE_MARKERS: &[&[u8]] = &[
    b"slowAES.decrypt",
    b"function toNumbers(",
    b"src=\"/aes.js\"",
];

#[derive(Debug, Clone)]
pub struct ProbeOutcome {
    pub report: DiagnosticReport,
    pub http_status: Option<u16>,
    pub challenge_detected: bool,
}

fn step(
    id: &str,
    label: &str,
    status: DiagnosticStepStatus,
    latency_ms: Option<u64>,
    detail: impl Into<String>,
) -> DiagnosticStep {
    DiagnosticStep {
        id: id.to_string(),
        label: label.to_string(),
        status,
        latency_ms,
        detail: detail.into(),
    }
}

fn elapsed_ms(started: Instant) -> u64 {
    started.elapsed().as_millis().min(u128::from(u64::MAX)) as u64
}

fn safe_error(error: &(dyn std::error::Error + 'static)) -> String {
    let mut text = error.to_string();
    let mut source = error.source();
    while let Some(cause) = source {
        let next = cause.to_string();
        if !next.is_empty() && !text.contains(&next) {
            text.push_str(": ");
            text.push_str(&next);
        }
        source = cause.source();
    }
    text.chars().take(240).collect()
}

fn contains_challenge(prefix: &[u8]) -> bool {
    CHALLENGE_MARKERS
        .iter()
        .any(|marker| prefix.windows(marker.len()).any(|window| window == *marker))
}

async fn read_prefix(response: &mut reqwest::Response) -> Vec<u8> {
    let mut prefix = Vec::with_capacity(4096);
    while prefix.len() < 16 * 1024 {
        match timeout(Duration::from_secs(3), response.chunk()).await {
            Ok(Ok(Some(chunk))) => {
                let remaining = 16 * 1024 - prefix.len();
                prefix.extend_from_slice(&chunk[..chunk.len().min(remaining)]);
            }
            Ok(Ok(None)) | Ok(Err(_)) | Err(_) => break,
        }
    }
    prefix
}

pub async fn probe() -> ProbeOutcome {
    let checked_at = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    let origin = PRODUCTION_ORIGIN.to_string();
    let host = PRODUCTION_HOST;
    let mut steps: Vec<DiagnosticStep> = Vec::with_capacity(3);

    // 1. DNS resolution.
    let dns_started = Instant::now();
    let dns_result = timeout(Duration::from_secs(5), lookup_host((host, 443_u16))).await;
    let addresses: Vec<SocketAddr> = match dns_result {
        Ok(Ok(iter)) => iter.collect(),
        Ok(Err(error)) => {
            steps.push(step(
                "dns",
                "DNS resolution",
                DiagnosticStepStatus::Failed,
                Some(elapsed_ms(dns_started)),
                format!(
                    "The production hostname could not be resolved. {}",
                    safe_error(&error)
                ),
            ));
            Vec::new()
        }
        Err(_) => {
            steps.push(step(
                "dns",
                "DNS resolution",
                DiagnosticStepStatus::Failed,
                Some(elapsed_ms(dns_started)),
                "The DNS lookup did not complete within 5 seconds.",
            ));
            Vec::new()
        }
    };

    if dns_result_was_ok(&steps, &addresses) {
        let preview = addresses
            .iter()
            .take(2)
            .map(|address| address.ip().to_string())
            .collect::<Vec<_>>()
            .join(", ");
        steps.push(step(
            "dns",
            "DNS resolution",
            DiagnosticStepStatus::Passed,
            Some(elapsed_ms(dns_started)),
            format!(
                "Resolved {host} to {} address{} ({preview}{}).",
                addresses.len(),
                if addresses.len() == 1 { "" } else { "es" },
                if addresses.len() > 2 { ", …" } else { "" }
            ),
        ));
    }

    // 2. TCP connectivity to port 443.
    let mut tcp_connected = false;
    if addresses.is_empty() {
        steps.push(step(
            "tcp",
            "TCP connection · port 443",
            DiagnosticStepStatus::Skipped,
            None,
            "Skipped because DNS did not return an address.",
        ));
    } else {
        let tcp_started = Instant::now();
        let tcp_result = timeout(Duration::from_secs(6), async {
            let mut last_error = String::from("No resolved address accepted a TCP connection.");
            for address in &addresses {
                match TcpStream::connect(*address).await {
                    Ok(stream) => {
                        drop(stream);
                        return Ok(*address);
                    }
                    Err(error) => {
                        last_error = safe_error(&error);
                    }
                }
            }
            Err(last_error)
        })
        .await;
        match tcp_result {
            Ok(Ok(address)) => {
                tcp_connected = true;
                steps.push(step(
                    "tcp",
                    "TCP connection · port 443",
                    DiagnosticStepStatus::Passed,
                    Some(elapsed_ms(tcp_started)),
                    format!("Connected to {} on port 443.", address.ip()),
                ));
            }
            Ok(Err(error)) => {
                steps.push(step(
                    "tcp",
                    "TCP connection · port 443",
                    DiagnosticStepStatus::Failed,
                    Some(elapsed_ms(tcp_started)),
                    format!("No resolved address accepted the connection. {error}"),
                ));
            }
            Err(_) => {
                steps.push(step(
                    "tcp",
                    "TCP connection · port 443",
                    DiagnosticStepStatus::Failed,
                    Some(elapsed_ms(tcp_started)),
                    "The TCP connection did not complete within 6 seconds.",
                ));
            }
        }
    }

    // 3. HTTPS request; rustls verifies the certificate and hostname.
    let mut http_status: Option<u16> = None;
    let mut challenge_detected = false;
    let mut https_failed = false;

    if !tcp_connected {
        steps.push(step(
            "https",
            "HTTPS & TLS verification",
            DiagnosticStepStatus::Skipped,
            None,
            "Skipped because the TCP connection was not established.",
        ));
        https_failed = true;
    } else {
        let https_started = Instant::now();
        let parsed = Url::parse(PRODUCTION_ORIGIN).expect("the compiled production URL is valid");
        let user_agent = format!("e-Munshi-Desktop/{}", env!("CARGO_PKG_VERSION"));
        let client = Client::builder()
            .connect_timeout(Duration::from_secs(6))
            .timeout(Duration::from_secs(12))
            .redirect(Policy::none())
            .user_agent(user_agent)
            .build();

        match client {
            Err(error) => {
                https_failed = true;
                steps.push(step(
                    "https",
                    "HTTPS & TLS verification",
                    DiagnosticStepStatus::Failed,
                    Some(elapsed_ms(https_started)),
                    format!(
                        "The secure HTTP client could not be created. {}",
                        safe_error(&error)
                    ),
                ));
            }
            Ok(client) => {
                let request = client
                    .get(parsed)
                    .header(reqwest::header::ACCEPT, "text/html")
                    .send()
                    .await;
                match request {
                    Ok(mut response) => {
                        let status = response.status();
                        http_status = Some(status.as_u16());
                        let prefix = read_prefix(&mut response).await;
                        challenge_detected = contains_challenge(&prefix);

                        let detail = if challenge_detected {
                            format!(
                                "HTTPS verified. HTTP {} returned the InfinityFree browser-verification challenge, which the workspace WebView completes.",
                                status.as_u16()
                            )
                        } else if status.is_redirection() {
                            format!(
                                "HTTPS verified. HTTP {} redirect received; the diagnostic does not follow redirects.",
                                status.as_u16()
                            )
                        } else if status.is_client_error() || status.is_server_error() {
                            format!(
                                "HTTPS was verified, but {host} returned HTTP {}.",
                                status.as_u16()
                            )
                        } else {
                            format!(
                                "HTTPS verified and HTTP {} received from {host}.",
                                status.as_u16()
                            )
                        };
                        steps.push(step(
                            "https",
                            "HTTPS & TLS verification",
                            DiagnosticStepStatus::Passed,
                            Some(elapsed_ms(https_started)),
                            detail,
                        ));
                    }
                    Err(error) => {
                        https_failed = true;
                        steps.push(step(
                            "https",
                            "HTTPS & TLS verification",
                            DiagnosticStepStatus::Failed,
                            Some(elapsed_ms(https_started)),
                            format!(
                                "A verified HTTPS response was not received. {}",
                                safe_error(&error)
                            ),
                        ));
                    }
                }
            }
        }
    }

    let overall = if https_failed {
        DiagnosticOverall::Failed
    } else if http_status.is_some_and(|code| (400..600).contains(&code)) {
        DiagnosticOverall::Degraded
    } else {
        DiagnosticOverall::Passed
    };

    ProbeOutcome {
        report: DiagnosticReport {
            overall,
            checked_at,
            origin,
            steps,
        },
        http_status,
        challenge_detected,
    }
}

/// A DNS failure is already represented by a failed step. A successful lookup
/// that returns zero addresses is treated the same way for clarity.
fn dns_result_was_ok(steps: &[DiagnosticStep], addresses: &[SocketAddr]) -> bool {
    addresses_nonempty(addresses) && !steps.iter().any(|item| item.id == "dns")
}

fn addresses_nonempty(addresses: &[SocketAddr]) -> bool {
    !addresses.is_empty()
}

pub fn to_connection_report(outcome: &ProbeOutcome) -> ConnectionReport {
    let state = match outcome.report.overall {
        DiagnosticOverall::Passed => ConnectionState::Online,
        DiagnosticOverall::Degraded => ConnectionState::Degraded,
        DiagnosticOverall::Failed => ConnectionState::Offline,
    };
    let message = match state {
        ConnectionState::Online if outcome.challenge_detected => {
            "Connected. InfinityFree's browser check completes inside the workspace window."
                .to_string()
        }
        ConnectionState::Online => {
            "Connected to e-Munshi over a verified HTTPS connection.".to_string()
        }
        ConnectionState::Degraded => format!(
            "e-Munshi responded with HTTP {}. The service may be temporarily unavailable.",
            outcome.http_status.unwrap_or(0)
        ),
        ConnectionState::Offline => {
            "Could not reach e-Munshi over a verified HTTPS connection.".to_string()
        }
    };
    let latency_ms = outcome
        .report
        .steps
        .iter()
        .filter_map(|item| item.latency_ms)
        .sum();

    ConnectionReport {
        state,
        reachable: state != ConnectionState::Offline,
        http_status: outcome.http_status,
        latency_ms,
        checked_at: outcome.report.checked_at.clone(),
        message,
        challenge_detected: outcome.challenge_detected,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn challenge_detection_matches_infinityfree_markers() {
        assert!(contains_challenge(
            b"<script>slowAES.decrypt(c,2,a,b)</script>"
        ));
        assert!(contains_challenge(
            b"var e=[];function toNumbers(d){return e}"
        ));
        assert!(contains_challenge(b"<script src=\"/aes.js\"></script>"));
        assert!(!contains_challenge(b"<html><body>e-Munshi</body></html>"));
        assert!(!contains_challenge(b""));
    }

    #[test]
    fn connection_state_maps_from_overall_outcome() {
        let make = |overall, http_status, challenge_detected| ProbeOutcome {
            report: DiagnosticReport {
                overall,
                checked_at: "2026-12-20T00:00:00.000Z".to_string(),
                origin: PRODUCTION_ORIGIN.to_string(),
                steps: vec![step(
                    "https",
                    "HTTPS & TLS verification",
                    DiagnosticStepStatus::Passed,
                    Some(120),
                    "fixture",
                )],
            },
            http_status,
            challenge_detected,
        };

        let online = to_connection_report(&make(DiagnosticOverall::Passed, Some(200), true));
        assert_eq!(online.state, ConnectionState::Online);
        assert!(online.reachable);
        assert!(online.challenge_detected);
        assert!(online.message.contains("browser check"));

        let degraded = to_connection_report(&make(DiagnosticOverall::Degraded, Some(503), false));
        assert_eq!(degraded.state, ConnectionState::Degraded);
        assert!(degraded.reachable);

        let offline = to_connection_report(&make(DiagnosticOverall::Failed, None, false));
        assert_eq!(offline.state, ConnectionState::Offline);
        assert!(!offline.reachable);
    }

    #[tokio::test]
    #[ignore = "requires live network access to the production origin"]
    async fn live_probe_reaches_production() {
        let outcome = probe().await;
        let connection = to_connection_report(&outcome);
        assert_eq!(
            outcome.report.overall,
            DiagnosticOverall::Passed,
            "live diagnostic failed: {:?}",
            outcome.report.steps
        );
        assert!(outcome.http_status.is_some());
        assert!(connection.reachable);
    }
}
