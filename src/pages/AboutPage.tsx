import crest from "../../assets/branding/smkmil-crest.png";
import { Icon } from "../components/Icon";
import { EXTERNAL_LINKS } from "../lib/links";
import type { DesktopInfo } from "../lib/types";

interface AboutPageProps {
  info: DesktopInfo;
  onOpenLink: (url: string) => void;
}

export function AboutPage({ info, onOpenLink }: AboutPageProps) {
  return (
    <div className="page-stack">
      <header className="page-heading page-heading--compact">
        <div>
          <p className="eyebrow">About this application</p>
          <h1>e-Munshi Desktop</h1>
          <p className="page-heading__lead">
            A Windows desktop gateway to the e-Munshi Digital Ecosystem, the
            school-owned digital platform of SMK Munshi Ibrahim.
          </p>
        </div>
      </header>

      <section className="about-hero">
        <div className="about-hero__brand">
          <span className="about-hero__crest-wrap">
            <img
              alt="SMK Munshi Ibrahim school crest"
              className="about-hero__crest"
              height="172"
              src={crest}
              width="158"
            />
          </span>
          <div>
            <p className="eyebrow eyebrow--small">e-Munshi Digital Ecosystem</p>
            <h2>One front door. One source of authority.</h2>
            <p>
              Desktop is the native Windows companion for the established e-Munshi
              web platform. It adds a focused launch and diagnostic experience while
              leaving authentication, roles and school records on the server.
            </p>
            <div className="about-hero__version">
              <span>Version {info.appVersion}</span>
              <span aria-hidden="true">·</span>
              <span>Windows {info.arch}</span>
              <span aria-hidden="true">·</span>
              <span>{info.buildProfile}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="about-grid">
        <section className="panel-card about-card">
          <p className="eyebrow eyebrow--small">Technical details</p>
          <h2>This installation</h2>
          <dl className="detail-list">
            <div>
              <dt>Product</dt>
              <dd>e-Munshi Desktop</dd>
            </div>
            <div>
              <dt>Application version</dt>
              <dd>{info.appVersion}</dd>
            </div>
            <div>
              <dt>Publisher</dt>
              <dd>GYTech | Digital Services Solutions</dd>
            </div>
            <div>
              <dt>Distribution</dt>
              <dd>
                {info.distributionChannel === "store"
                  ? "Microsoft Store (MSIX)"
                  : "GitHub Releases (NSIS)"}
              </dd>
            </div>
            <div>
              <dt>Framework</dt>
              <dd>Tauri {info.tauriVersion}</dd>
            </div>
            <div>
              <dt>WebView2 runtime</dt>
              <dd>{info.webviewVersion}</dd>
            </div>
            <div>
              <dt>Platform</dt>
              <dd>
                {info.os} · {info.arch}
              </dd>
            </div>
            <div>
              <dt>Workspace origin</dt>
              <dd className="detail-list__mono">{info.workspaceOrigin}</dd>
            </div>
          </dl>
        </section>

        <section className="panel-card about-card">
          <p className="eyebrow eyebrow--small">Project &amp; support</p>
          <h2>Documentation and help</h2>
          <p className="about-card__intro">
            These links open in your default browser. They are the maintained
            reference for installation, security and support.
          </p>
          <div className="about-links">
            <button className="about-link" onClick={() => onOpenLink(EXTERNAL_LINKS.repository)} type="button">
              <span><strong>Source repository</strong><small>admin-smkmil/emunshi on GitHub</small></span>
              <Icon name="external" size={16} />
            </button>
            <button className="about-link" onClick={() => onOpenLink(EXTERNAL_LINKS.releases)} type="button">
              <span><strong>Releases &amp; version history</strong><small>Installers, checksums and release notes</small></span>
              <Icon name="external" size={16} />
            </button>
            <button className="about-link" onClick={() => onOpenLink(EXTERNAL_LINKS.installation)} type="button">
              <span><strong>Installation guide</strong><small>Setup, first launch and removal</small></span>
              <Icon name="external" size={16} />
            </button>
            <button className="about-link" onClick={() => onOpenLink(EXTERNAL_LINKS.issues)} type="button">
              <span><strong>Report an issue</strong><small>Use the GitHub issue tracker</small></span>
              <Icon name="external" size={16} />
            </button>
            <button className="about-link" onClick={() => onOpenLink(EXTERNAL_LINKS.support)} type="button">
              <span><strong>e-Munshi Digital Support</strong><small>admin.smkmil@gmail.com</small></span>
              <Icon name="external" size={16} />
            </button>
          </div>
        </section>
      </div>

      <section className="panel-card licence-card">
        <div>
          <p className="eyebrow eyebrow--small">Licence &amp; ownership</p>
          <h2>Proprietary · All Rights Reserved</h2>
          <p>
            Copyright © 2026 SMK Munshi Ibrahim. The e-Munshi name, school crest,
            GYTech marks and this desktop application are not offered for reuse or
            redistribution without written permission. Third-party components retain
            their own licences.
          </p>
        </div>
        <div className="licence-card__links">
          <button className="text-link" onClick={() => onOpenLink(EXTERNAL_LINKS.privacy)} type="button">
            Privacy notice <Icon name="external" size={14} />
          </button>
          <button className="text-link" onClick={() => onOpenLink(EXTERNAL_LINKS.securityPolicy)} type="button">
            Security policy <Icon name="external" size={14} />
          </button>
          <button
            className="text-link"
            onClick={() =>
              onOpenLink(
                "https://github.com/admin-smkmil/emunshi/blob/main/THIRD_PARTY_NOTICES.md",
              )
            }
            type="button"
          >
            Third-party notices <Icon name="external" size={14} />
          </button>
        </div>
      </section>
    </div>
  );
}
