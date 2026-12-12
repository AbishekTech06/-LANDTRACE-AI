import type { ReactNode } from "react";

export interface AppShellProps {
  topBar: ReactNode;
  children: ReactNode;
}

export function AppShell({ topBar, children }: AppShellProps) {
  return (
    <div className="lt-shell">
      {topBar}
      <main className="lt-container">{children}</main>
    </div>
  );
}
