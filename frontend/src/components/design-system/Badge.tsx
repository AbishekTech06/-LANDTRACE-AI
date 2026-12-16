import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "blue"
  | "emerald"
  | "gold"
  | "forest"
  | "teal"
  | "cyan"
  | "violet"
  | "amber"
  | "rose"
  | "navy";

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  pulse?: boolean;
  className?: string;
}

export function Badge({
  children,
  variant = "neutral",
  pulse = false,
  className = "",
}: BadgeProps) {
  const variantClass = variant === "neutral" ? "" : `lt-badge--${variant}`;
  return (
    <span className={`lt-badge ${variantClass} ${className}`.trim()}>
      {pulse ? <span className="lt-pulse-dot" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
