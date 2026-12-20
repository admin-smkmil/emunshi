import { Icon } from "./Icon";
import type { UpdateProgress } from "../lib/types";
import type { Update } from "../lib/updater";

interface UpdateBannerProps {
  error: string | null;
  installing: boolean;
  onDismiss: () => void;
  onInstall: () => void;
  progress: UpdateProgress | null;
  update: Update;
}

function progressText(progress: UpdateProgress | null): string {
  if (!progress) {
    return "Preparing update…";
  }
  if (progress.phase === "installing") {
    return "Installing update…";
  }
  if (progress.percent === null) {
    return "Downloading update…";
  }
  return `Downloading update… ${progress.percent}%`;
}

export function UpdateBanner({
  error,
  installing,
  onDismiss,
  onInstall,
  progress,
  update,
}: UpdateBannerProps) {
  const notes = update.body?.trim();
  return (
    <section aria-label="Application update" className="update-banner">
      <span className="update-banner__icon" aria-hidden="true">
        <Icon name="download" size={22} />
      </span>
      <div className="update-banner__copy">
        <p className="update-banner__title">
          e-Munshi Desktop <strong>v{update.version}</strong> is available
        </p>
        <p className="update-banner__text">
          {installing
            ? progressText(progress)
            : notes
              ? notes.slice(0, 260)
              : "A signed update is ready to download and install."}
        </p>
        {error && (
          <p className="update-banner__error" role="alert">
            {error}
          </p>
        )}
        {installing && (
          <div
            aria-label="Update progress"
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={progress?.percent ?? undefined}
            className="update-progress"
            role="progressbar"
          >
            <span
              className={
                progress?.percent === null && progress?.phase === "installing"
                  ? "update-progress__bar update-progress__bar--indeterminate"
                  : "update-progress__bar"
              }
              style={{ width: `${progress?.percent ?? 30}%` }}
            />
          </div>
        )}
      </div>
      <div className="update-banner__actions">
        <button
          className="btn btn--primary btn--small"
          disabled={installing}
          onClick={onInstall}
          type="button"
        >
          {installing ? "Updating…" : "Install update"}
        </button>
        <button
          className="btn btn--quiet btn--small"
          disabled={installing}
          onClick={onDismiss}
          type="button"
        >
          Later
        </button>
      </div>
    </section>
  );
}
