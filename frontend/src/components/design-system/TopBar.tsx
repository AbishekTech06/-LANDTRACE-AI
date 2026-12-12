import type { ReactNode } from "react";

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
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 16.5L8.5 11L13 15.5L21 7.5"
                stroke="#34d399"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="21" cy="7.5" r="2.2" fill="#22d3ee" />
              <path
                d="M4 20H20"
                stroke="rgba(148, 163, 184, 0.45)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div>
            <div className="lt-brand-title">
              <span>LandTrace AI</span>
              <span className="lt-badge lt-badge--emerald">PHASE 01</span>
            </div>
            <div className="lt-brand-subtitle">Obsidian Cartographic Engine</div>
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
