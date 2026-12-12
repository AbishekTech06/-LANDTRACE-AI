import type { ReactNode } from "react";
import { Compass } from "lucide-react";

export interface TopBarTab {
  id: string;
  label: string;
}

export interface TopBarProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  tabs: TopBarTab[];
  statusSlot?: ReactNode;
}

export function TopBar({ activeTab, onSelectTab, tabs, statusSlot }: TopBarProps) {
  return (
    <header className="lt-topbar">
      <div className="lt-topbar-inner">
        <div className="lt-brand">
          <div className="lt-brand-mark" aria-hidden="true">
            <Compass size={19} />
          </div>
          <div>
            <div className="lt-brand-title">
              <span>LandTrace AI</span>
              <span className="lt-badge lt-badge--emerald">ENTERPRISE GIS</span>
            </div>
            <div className="lt-brand-subtitle">Land Intelligence Platform</div>
          </div>
        </div>

        <nav className="lt-nav-tabs" aria-label="Workspace sections">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`lt-nav-tab ${activeTab === tab.id ? "is-active" : ""}`}
              onClick={() => onSelectTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div>{statusSlot}</div>
      </div>
    </header>
  );
}
