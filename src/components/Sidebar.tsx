import crest from "../../assets/branding/smkmil-crest.png";
import { Icon, type IconName } from "./Icon";
import type { Page } from "../lib/types";

interface SidebarProps {
  page: Page;
  version: string;
  onNavigate: (page: Page) => void;
}

const navigation: Array<{ page: Page; label: string; icon: IconName }> = [
  { page: "overview", label: "Overview", icon: "overview" },
  { page: "diagnostics", label: "Diagnostics", icon: "diagnostics" },
  { page: "settings", label: "Settings", icon: "settings" },
  { page: "about", label: "About", icon: "about" },
];

export function Sidebar({ page, version, onNavigate }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar__top">
        <div className="brand" aria-label="e-Munshi Desktop">
          <span className="brand__crest-wrap">
            <img
              alt=""
              className="brand__crest"
              height="54"
              src={crest}
              width="50"
            />
          </span>
          <span className="brand__copy">
            <span className="brand__name">e-Munshi</span>
            <span className="brand__product">Desktop</span>
          </span>
        </div>
        <div className="sidebar__rule" aria-hidden="true" />
        <p className="sidebar__section-label">Workspace hub</p>
        <nav aria-label="Desktop navigation" className="sidebar__nav">
          {navigation.map((item) => (
            <button
              aria-current={page === item.page ? "page" : undefined}
              className={`nav-item${page === item.page ? " nav-item--active" : ""}`}
              key={item.page}
              onClick={() => onNavigate(item.page)}
              type="button"
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
              {page === item.page && (
                <span aria-hidden="true" className="nav-item__marker" />
              )}
            </button>
          ))}
        </nav>
      </div>

      <div className="sidebar__bottom">
        <div className="sidebar__ecosystem">
          <span className="sidebar__ecosystem-kicker">Official desktop access</span>
          <p>
            One secure front door to the e-Munshi Digital Ecosystem for SMK Munshi
            Ibrahim.
          </p>
        </div>
        <div className="sidebar__meta">
          <span>Desktop v{version}</span>
          <span aria-hidden="true">·</span>
          <span>Windows x64</span>
        </div>
      </div>
    </aside>
  );
}
