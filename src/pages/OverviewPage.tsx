import crest from "../../assets/branding/smkmil-crest.png";
import { Icon } from "../components/Icon";
import { StatusBadge } from "../components/StatusBadge";
import {
  formatTimestamp,
  type ConnectionReport,
  type DesktopInfo,
  type Page,
} from "../lib/types";

interface OverviewPageProps {
  checking: boolean;
  connection: ConnectionReport | null;
  info: DesktopInfo;
  onCheckConnection: () => void;
  onNavigate: (page: Page) => void;
  onOpenWorkspace: () => void;
  opening: boolean;
  updateAvailable: string | null;
  workspaceOpen: boolean;
}

const steps = [
  {
    number: "01",
    title: "Open the workspace",
    text: "e-Munshi loads in a dedicated, restricted WebView2 window.",
  },
  {
    number: "02",
    title: "Sign in with e-Munshi",
    text: "Use your existing account and any required second factor.",
  },
  {
    number: "03",
    title: "Work within your role",
    text: "Applications appear and actions succeed only when e-Munshi allows them.",
  },
];

export function OverviewPage({
  checking,
  connection,
  info,
  onCheckConnection,
  onNavigate,
  onOpenWorkspace,
  opening,
  updateAvailable,
  workspaceOpen,
}: OverviewPageProps) {
  const state = checking && !connection ? "checking" : (connection?.state ?? "offline");
  const online = state === "online";
  const buttonLabel = opening
    ? "Opening workspace…"
    : online
      ? "Open e-Munshi"
      : checking
        ? "Checking connection…"
        : "Workspace unavailable";

  return (
    <div className="page-stack">
      <header className="page-heading">
        <p className="eyebrow">e-Munshi Digital Ecosystem</p>
        <h1>
          Your school workspace,
          <br />
          one click away.
        </h1>
        <p className="page-heading__lead">
          A focused desktop front door to the official e-Munshi platform — built for
          staff who need the right workspace, without the browser clutter.
        </p>
      </header>

      <section className={`hero-card${online ? "" : " hero-card--unavailable"}`}>
        <div aria-hidden="true" className="hero-card__ornament hero-card__ornament--one" />
        <div aria-hidden="true" className="hero-card__ornament hero-card__ornament--two" />
        <div className="hero-card__content">
          <span className="hero-card__kicker">
            <span className="hero-card__kicker-dot" aria-hidden="true" />
            Official workspace
          </span>
          <h2>{online ? "Ready when you are." : "Workspace is out of reach."}</h2>
          <p className="hero-card__description">
            {online
              ? "Continue to the live e-Munshi Digital Ecosystem. Your role, application access and session are handled by the existing platform."
              : "e-Munshi Desktop could not confirm a secure connection to the production service. Check your network, then try again."}
          </p>
          <div className="hero-card__actions">
            <button
              className="btn btn--gold btn--large"
              disabled={!online || checking || opening}
              onClick={onOpenWorkspace}
              type="button"
            >
              <span>{buttonLabel}</span>
              <Icon name="arrowRight" size={19} />
            </button>
            <button
              className="btn btn--outline-light btn--large"
              disabled={checking}
              onClick={onCheckConnection}
              type="button"
            >
              <Icon className={checking ? "spin" : undefined} name="refresh" size={18} />
              <span>{checking ? "Checking…" : "Check connection"}</span>
            </button>
          </div>
          <p className="hero-card__assurance">
            <Icon name="lock" size={15} />
            <span>
              You sign in inside e-Munshi. Desktop never receives or stores your
              password.
            </span>
          </p>
        </div>
        <div className="hero-card__crest-panel" aria-hidden="true">
          <div className="hero-card__crest-halo" />
          <img
            alt=""
            className="hero-card__crest"
            height="256"
            src={crest}
            width="235"
          />
          <p className="hero-card__school">SMK Munshi Ibrahim</p>
          <p className="hero-card__motto">Labis, Johor</p>
        </div>
        <div className="hero-card__status">
          <StatusBadge compact state={state} />
          <span className="hero-card__origin">{info.workspaceOrigin.replace("https://", "")}</span>
        </div>
      </section>

      <section aria-label="Workspace status" className="stat-grid">
        <article className="stat-card">
          <span className="stat-card__icon stat-card__icon--blue" aria-hidden="true">
            <Icon name="globe" size={21} />
          </span>
          <div className="stat-card__copy">
            <p className="stat-card__label">e-Munshi connection</p>
            <p className="stat-card__value">
              {state === "online"
                ? "Connected"
                : state === "degraded"
                  ? "Service issue"
                  : state === "checking"
                    ? "Checking…"
                    : "Offline"}
            </p>
            <p className="stat-card__detail">
              {connection
                ? `${connection.latencyMs} ms · HTTPS verified · ${formatTimestamp(connection.checkedAt)}`
                : "Waiting for the first secure check."}
            </p>
          </div>
        </article>

        <article className="stat-card">
          <span className="stat-card__icon stat-card__icon--gold" aria-hidden="true">
            <Icon name="laptop" size={21} />
          </span>
          <div className="stat-card__copy">
            <p className="stat-card__label">Workspace window</p>
            <p className="stat-card__value">
              {workspaceOpen ? "Open" : "Ready to open"}
            </p>
            <p className="stat-card__detail">
              {workspaceOpen
                ? "A dedicated e-Munshi window is active."
                : "Separate from this local desktop shell."}
            </p>
          </div>
        </article>

        <article className="stat-card">
          <span className="stat-card__icon stat-card__icon--green" aria-hidden="true">
            <Icon name="shield" size={21} />
          </span>
          <div className="stat-card__copy">
            <p className="stat-card__label">Desktop version</p>
            <p className="stat-card__value">v{info.appVersion}</p>
            <p className="stat-card__detail">
              {updateAvailable
                ? `v${updateAvailable} is available to install.`
                : "Signed updates from GitHub Releases."}
            </p>
          </div>
        </article>
      </section>

      <div className="overview-columns">
        <section className="panel-card panel-card--steps">
          <div className="panel-card__heading">
            <div>
              <p className="eyebrow eyebrow--small">How it fits together</p>
              <h2>A familiar sign-in, a dedicated workspace.</h2>
            </div>
          </div>
          <ol className="step-list">
            {steps.map((step) => (
              <li className="step-item" key={step.number}>
                <span className="step-item__number" aria-hidden="true">
                  {step.number}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="panel-card panel-card--safeguards">
          <p className="eyebrow eyebrow--small">Desktop safeguards</p>
          <h2>Your existing access, unchanged.</h2>
          <p className="panel-card__intro">
            The desktop app is a gateway, not a second authority. It adds no
            permissions and does not cache school records on this PC.
          </p>
          <ul className="check-list">
            <li>
              <span className="check-list__icon" aria-hidden="true">
                <Icon name="shield" size={17} />
              </span>
              <div>
                <strong>Server-enforced permissions</strong>
                <span>e-Munshi RBAC and application access remain the authority.</span>
              </div>
            </li>
            <li>
              <span className="check-list__icon" aria-hidden="true">
                <Icon name="lock" size={17} />
              </span>
              <div>
                <strong>Isolated desktop privileges</strong>
                <span>The remote workspace cannot call desktop native commands.</span>
              </div>
            </li>
            <li>
              <span className="check-list__icon" aria-hidden="true">
                <Icon name="download" size={17} />
              </span>
              <div>
                <strong>Signed application updates</strong>
                <span>Update packages are verified before installation begins.</span>
              </div>
            </li>
          </ul>
          <button
            className="text-link"
            onClick={() => onNavigate("diagnostics")}
            type="button"
          >
            Run a connection diagnostic
            <Icon name="arrowRight" size={16} />
          </button>
        </section>
      </div>

      <aside className="reminder-strip">
        <span className="reminder-strip__icon" aria-hidden="true">
          <Icon name="power" size={18} />
        </span>
        <p>
          <strong>On a shared computer?</strong> Use Sign out inside e-Munshi when you
          finish, then close the workspace window.
        </p>
        <span className="reminder-strip__tag">Session safety</span>
      </aside>
    </div>
  );
}
