import { useEffect, useState } from "react";

import { Icon, type IconName } from "../components/Icon";
import { Toggle } from "../components/Toggle";
import { EXTERNAL_LINKS } from "../lib/links";
import type { DesktopSettings } from "../lib/types";

interface SettingsPageProps {
  clearing: boolean;
  onCheckUpdates: () => void;
  onClearSession: () => Promise<void>;
  onOpenLink: (url: string) => void;
  onUpdateSettings: (patch: Partial<DesktopSettings>) => Promise<void>;
  saveError: string | null;
  savedAt: number | null;
  saving: boolean;
  sessionMessage: string | null;
  settings: DesktopSettings;
  storeManagedUpdates: boolean;
  updateCheckMessage: { tone: "success" | "error"; text: string } | null;
  updateChecking: boolean;
}

const helpLinks: Array<{ label: string; url: string; icon: IconName }> = [
  { label: "Installation guide", url: EXTERNAL_LINKS.installation, icon: "laptop" },
  { label: "Troubleshooting", url: EXTERNAL_LINKS.troubleshooting, icon: "diagnostics" },
  { label: "Privacy notice", url: EXTERNAL_LINKS.privacy, icon: "shield" },
  { label: "Security policy", url: EXTERNAL_LINKS.securityPolicy, icon: "lock" },
];

export function SettingsPage({
  clearing,
  onCheckUpdates,
  onClearSession,
  onOpenLink,
  onUpdateSettings,
  saveError,
  savedAt,
  saving,
  sessionMessage,
  settings,
  storeManagedUpdates,
  updateCheckMessage,
  updateChecking,
}: SettingsPageProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (savedAt === null) {
      return;
    }
    setJustSaved(true);
    const timeout = window.setTimeout(() => setJustSaved(false), 2400);
    return () => window.clearTimeout(timeout);
  }, [savedAt]);

  async function confirmClear() {
    await onClearSession();
    setConfirmingClear(false);
  }

  return (
    <div className="page-stack">
      <header className="page-heading page-heading--compact">
        <div>
          <p className="eyebrow">Desktop preferences</p>
          <h1>Settings</h1>
          <p className="page-heading__lead">
            Choose how e-Munshi Desktop starts and updates. Changes are saved to
            this Windows account only.
          </p>
        </div>
        <div aria-live="polite" className="save-indicator">
          {saving ? (
            <>
              <Icon className="spin" name="refresh" size={15} />
              Saving…
            </>
          ) : justSaved ? (
            <>
              <Icon name="check" size={15} />
              Settings saved
            </>
          ) : null}
        </div>
      </header>

      {saveError && (
        <div className="inline-alert inline-alert--error" role="alert">
          <Icon name="alert" size={18} />
          <p>{saveError}</p>
        </div>
      )}

      <div className="settings-layout">
        <div className="settings-column">
          <section className="panel-card settings-card">
            <div className="settings-card__heading">
              <span className="settings-card__icon" aria-hidden="true">
                <Icon name="laptop" size={20} />
              </span>
              <div>
                <h2>Startup &amp; workspace</h2>
                <p>Control how the desktop hub hands over to the live platform.</p>
              </div>
            </div>
            <Toggle
              checked={settings.autoOpenWorkspace}
              description="Open the e-Munshi workspace automatically after the startup connection check succeeds."
              label="Open workspace at launch"
              onChange={(checked) => void onUpdateSettings({ autoOpenWorkspace: checked })}
            />
            <Toggle
              checked={settings.checkUpdatesOnStart}
              description={
                storeManagedUpdates
                  ? "Microsoft Store delivers updates for this edition. GitHub update checks are disabled."
                  : "Check GitHub Releases once at startup. Only the app version and update metadata are requested."
              }
              disabled={storeManagedUpdates}
              label="Check for updates at startup"
              onChange={(checked) =>
                void onUpdateSettings({ checkUpdatesOnStart: checked })
              }
            />
            <div className="settings-action-row">
              <div>
                <strong>Check now</strong>
                <span>
                  {storeManagedUpdates
                    ? "Microsoft Store keeps this edition up to date."
                    : "Look for a newer signed release of e-Munshi Desktop."}
                </span>
              </div>
              <button
                className="btn btn--secondary btn--small"
                disabled={updateChecking || storeManagedUpdates}
                onClick={onCheckUpdates}
                type="button"
              >
                <Icon className={updateChecking ? "spin" : undefined} name="refresh" size={15} />
                {storeManagedUpdates
                  ? "Managed by Microsoft Store"
                  : updateChecking
                    ? "Checking…"
                    : "Check for updates"}
              </button>
            </div>
            {storeManagedUpdates && (
              <p className="settings-feedback settings-feedback--success" role="status">
                Updates for the Microsoft Store edition are managed by Microsoft Store.
              </p>
            )}
            {updateCheckMessage && (
              <p
                className={`settings-feedback settings-feedback--${updateCheckMessage.tone}`}
                role="status"
              >
                {updateCheckMessage.text}
              </p>
            )}
          </section>

          <section className="panel-card settings-card">
            <div className="settings-card__heading">
              <span className="settings-card__icon" aria-hidden="true">
                <Icon name="shield" size={20} />
              </span>
              <div>
                <h2>Notifications</h2>
                <p>Optional Windows notifications from the desktop shell.</p>
              </div>
            </div>
            <Toggle
              checked={settings.notificationsEnabled}
              description="Show a Windows notification when a signed application update is found. Windows may ask for notification permission."
              label="Notify me about updates"
              onChange={(checked) =>
                void onUpdateSettings({ notificationsEnabled: checked })
              }
            />
            <p className="settings-card__fine-print">
              No notifications are sent for school activity, messages or grades. Those
              remain inside e-Munshi.
            </p>
          </section>
        </div>

        <div className="settings-column">
          <section className="panel-card settings-card">
            <div className="settings-card__heading">
              <span className="settings-card__icon settings-card__icon--gold" aria-hidden="true">
                <Icon name="lock" size={20} />
              </span>
              <div>
                <h2>Local session data</h2>
                <p>The workspace keeps its session inside WebView2 on this PC.</p>
              </div>
            </div>
            <p className="settings-card__body">
              e-Munshi Desktop does not read or copy your session. To end a session
              properly, use <strong>Sign out</strong> inside the workspace. You can also
              remove the workspace&apos;s locally stored cookies and browser data here.
            </p>
            {!confirmingClear ? (
              <button
                className="btn btn--danger-outline btn--small"
                disabled={clearing}
                onClick={() => setConfirmingClear(true)}
                type="button"
              >
                <Icon name="power" size={16} />
                Clear local session data…
              </button>
            ) : (
              <div className="confirm-box" role="group" aria-label="Confirm session clear">
                <p>
                  Close the workspace and remove its local cookies and browser data?
                  Your account is not changed.
                </p>
                <div className="confirm-box__actions">
                  <button
                    className="btn btn--danger btn--small"
                    disabled={clearing}
                    onClick={() => void confirmClear()}
                    type="button"
                  >
                    {clearing ? "Clearing…" : "Clear session data"}
                  </button>
                  <button
                    className="btn btn--quiet btn--small"
                    disabled={clearing}
                    onClick={() => setConfirmingClear(false)}
                    type="button"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {sessionMessage && (
              <p className="settings-feedback settings-feedback--success" role="status">
                {sessionMessage}
              </p>
            )}
          </section>

          <section className="panel-card settings-card">
            <div className="settings-card__heading">
              <span className="settings-card__icon" aria-hidden="true">
                <Icon name="about" size={20} />
              </span>
              <div>
                <h2>Help &amp; policies</h2>
                <p>Open the reference for this installation.</p>
              </div>
            </div>
            <div className="link-grid">
              {helpLinks.map((link) => (
                <button
                  className="link-tile"
                  key={link.label}
                  onClick={() => onOpenLink(link.url)}
                  type="button"
                >
                  <Icon name={link.icon} size={17} />
                  <span>{link.label}</span>
                  <Icon className="link-tile__arrow" name="external" size={14} />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
