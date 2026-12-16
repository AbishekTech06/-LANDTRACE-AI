import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "blue"
  | "teal"
  | "violet"
  | "gold"
  | "secondary"
  | "ghost"
  | "danger";
export type ButtonSize = "md" | "sm";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  isLoading = false,
  disabled = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const sizeClass = size === "sm" ? "lt-btn--sm" : "";
  return (
    <button
      disabled={Boolean(disabled || isLoading)}
      className={`lt-btn lt-btn--${variant} ${sizeClass} ${className}`.trim()}
      {...props}
    >
      {isLoading ? <Loader2 size={14} className="animate-spin shrink-0" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
