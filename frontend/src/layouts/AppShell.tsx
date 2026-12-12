import type { ReactNode } from "react";

export interface AppShellProps {
  topBar: ReactNode;
  children: ReactNode;
}

export function AppShell({ topBar, children }: AppShellProps) {
  return (
    <div className="lt-shell lt-survey-grid">
      {topBar}
      <main className="lt-container lt-page-enter">{children}</main>
    </div>
  );
}
