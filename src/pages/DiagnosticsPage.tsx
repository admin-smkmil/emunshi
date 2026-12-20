import { useEffect } from "react";

import { Icon, type IconName } from "../components/Icon";
import {
  formatTimestamp,
  type DesktopInfo,
  type DiagnosticOverall,
  type DiagnosticReport,
  type DiagnosticStep,
} from "../lib/types";

interface DiagnosticsPageProps {
  error: string | null;
  info: DesktopInfo;
  onRun: () => void;
  report: DiagnosticReport | null;
  running: boolean;
}

const overallCopy: Record<
  DiagnosticOverall,
  { label: string; text: string; icon: IconName }
> = {
  passed: {
    label: "Connection healthy",
    text: "The official e-Munshi origin answered over a verified HTTPS connection.",
    icon: "check",
  },
  degraded: {
    label: "Service reachable with issues",
    text: "The network path works, but e-Munshi returned a server error. Try again shortly.",
    icon: "alert",
  },
  failed: {
    label: "Connection failed",
    text: "The desktop app could not reach e-Munshi over a trusted connection. Review the steps below.",
    icon: "close",
  },
};

function StepRow({ step }: { step: DiagnosticStep }) {
  const icon: IconName =
    step.status === "passed" ? "check" : step.status === "failed" ? "close" : "clock";
  return (
    <li className={`diag-step diag-step--${step.status}`}>
      <span className="diag-step__icon" aria-hidden="true">
        <Icon name={icon} size={17} />
      </span>
      <div className="diag-step__copy">
        <div className="diag-step__title-row">
          <h3>{step.label}</h3>
          <span className="diag-step__pill">
            {step.status === "passed"
              ? "Passed"
              : step.status === "failed"
                ? "Failed"
                : "Skipped"}
            {step.latencyMs !== null ? ` · ${step.latencyMs} ms` : ""}
          </span>
        </div>
        <p>{step.detail}</p>
      </div>
    </li>
  );
}

export function DiagnosticsPage({
  error,
  info,
  onRun,
  report,
  running,
}: DiagnosticsPageProps) {
  useEffect(() => {
    if (!report && !running) {
      onRun();
    }
  }, [onRun, report, running]);

  const summary = report ? overallCopy[report.overall] : null;

  return (
    <div className="page-stack">
      <header className="page-heading page-heading--compact">
        <div>
          <p className="eyebrow">Connection diagnostics</p>
          <h1>Check the path to e-Munshi.</h1>
          <p className="page-heading__lead">
            A live, read-only check of DNS, TCP connectivity and the HTTPS
            connection to the official production origin.
          </p>
        </div>
        <button
          className="btn btn--primary"
          disabled={running}
          onClick={onRun}
          type="button"
        >
          <Icon className={running ? "spin" : undefined} name="refresh" size={17} />
          <span>{running ? "Running checks…" : "Run diagnostics"}</span>
        </button>
      </header>

      {error && (
        <div className="inline-alert inline-alert--error" role="alert">
          <Icon name="alert" size={18} />
          <p>{error}</p>
        </div>
      )}

      <div className="diagnostics-layout">
        <section className="panel-card diagnostics-panel">
          <div className="diagnostics-panel__header">
            <div>
              <p className="eyebrow eyebrow--small">Latest check</p>
              <h2>
                {running
                  ? "Testing the connection…"
                  : summary
                    ? summary.label
                    : "Not checked yet"}
              </h2>
            </div>
            {report && !running && (
              <span className="diagnostics-panel__time">
                <Icon name="clock" size={15} />
                {formatTimestamp(report.checkedAt)}
              </span>
            )}
          </div>

          {report && summary ? (
            <>
              <div className={`diag-summary diag-summary--${report.overall}`}>
                <span className="diag-summary__icon" aria-hidden="true">
                  <Icon name={summary.icon} size={22} />
                </span>
                <p>{summary.text}</p>
              </div>
              <ol aria-label="Diagnostic steps" className="diag-steps">
                {report.steps.map((step) => (
                  <StepRow key={step.id} step={step} />
                ))}
              </ol>
              <p className="diagnostics-panel__note">
                <Icon name="lock" size={15} />
                <span>
                  Checks run from the desktop process against only{" "}
                  <strong>{report.origin.replace("https://", "")}</strong>. No account
                  credentials, cookies or student records are read.
                </span>
              </p>
            </>
          ) : (
            <div className="diagnostics-skeleton" aria-live="polite">
              <span className="skeleton-line skeleton-line--wide" />
              <span className="skeleton-line" />
              <span className="skeleton-line skeleton-line--short" />
              <p>Running secure connection checks…</p>
            </div>
          )}
        </section>

        <aside className="panel-card environment-card">
          <p className="eyebrow eyebrow--small">This installation</p>
          <h2>Environment</h2>
          <dl className="detail-list">
            <div>
              <dt>Application</dt>
              <dd>e-Munshi Desktop {info.appVersion}</dd>
            </div>
            <div>
              <dt>Tauri runtime</dt>
              <dd>{info.tauriVersion}</dd>
            </div>
            <div>
              <dt>WebView2</dt>
              <dd>{info.webviewVersion}</dd>
            </div>
            <div>
              <dt>Platform</dt>
              <dd>
                {info.os} · {info.arch}
              </dd>
            </div>
            <div>
              <dt>Production origin</dt>
              <dd className="detail-list__mono">
                {info.workspaceOrigin.replace("https://", "")}
              </dd>
            </div>
          </dl>
          <div className="environment-card__hint">
            <Icon name="alert" size={16} />
            <p>
              HTTP status 200 with an InfinityFree browser check is expected. The
              workspace window completes that check in its own WebView.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
