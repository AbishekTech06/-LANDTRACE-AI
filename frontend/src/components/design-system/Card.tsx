import type { ReactNode } from "react";

export interface CardProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  interactive?: boolean;
  elevated3d?: boolean;
  children: ReactNode;
  className?: string;
}

export function Card({
  eyebrow,
  title,
  description,
  icon,
  actions,
  interactive = false,
  elevated3d = false,
  children,
  className = "",
}: CardProps) {
  const hasHeader = Boolean(eyebrow || title || description || icon || actions);
  return (
    <section
      className={`lt-card min-w-0 overflow-hidden ${interactive ? "lt-card--interactive" : ""} ${
        elevated3d ? "lt-card--elevated-3d" : ""
      } ${className}`.trim()}
    >
      {hasHeader ? (
        <header className="lt-card-header">
          <div className="flex items-start gap-2.5 min-w-0">
            {icon ? (
              <div className="w-8 h-8 shrink-0 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 grid place-items-center text-[#F5D77A] mt-0.5 shadow-xs">
                {icon}
              </div>
            ) : null}
            <div className="min-w-0">
              {eyebrow ? <div className="lt-card-eyebrow">{eyebrow}</div> : null}
              {title ? <h2 className="lt-card-title">{title}</h2> : null}
              {description ? <p className="lt-card-description">{description}</p> : null}
            </div>
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </header>
      ) : null}
      <div className="lt-card-body">{children}</div>
    </section>
  );
}
