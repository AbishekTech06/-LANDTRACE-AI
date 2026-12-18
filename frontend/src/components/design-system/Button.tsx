import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { motion, useReducedMotion, type HTMLMotionProps, type MotionStyle } from "framer-motion";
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

export interface ButtonProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd" | "style"
  > {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  style?: CSSProperties;
  children: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  isLoading = false,
  disabled = false,
  className = "",
  style,
  children,
  ...props
}: ButtonProps) {
  const prefersReduced = useReducedMotion();
  const isDisabled = Boolean(disabled || isLoading);
  const sizeClass = size === "sm" ? "lt-btn--sm" : "";
  const tapProps: Partial<HTMLMotionProps<"button">> =
    !prefersReduced && !isDisabled
      ? {
          whileTap: { scale: 0.985, y: 1 },
          transition: { type: "spring", stiffness: 520, damping: 32 },
        }
      : {};

  return (
    <motion.button
      disabled={isDisabled}
      style={style as MotionStyle | undefined}
      className={`lt-btn lt-btn--${variant} ${sizeClass} ${className}`.trim()}
      {...tapProps}
      {...(props as Omit<HTMLMotionProps<"button">, "style" | "children">)}
    >
      {isLoading ? <Loader2 size={14} className="animate-spin shrink-0" aria-hidden="true" /> : null}
      {children}
    </motion.button>
  );
}
