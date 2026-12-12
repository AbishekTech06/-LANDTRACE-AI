import type { ReactNode } from "react";

export interface CardProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  interactive?: boolean;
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
  children,
  className = "",
}: CardProps) {
  const hasHeader = Boolean(eyebrow || title || description || icon || actions);
  return (
    <section
      className={`lt-card min-w-0 overflow-hidden ${interactive ? "lt-card--interactive" : ""} ${className}`.trim()}
    >
      {hasHeader ? (
        <header className="lt-card-header">
          <div className="flex items-start gap-2.5 min-w-0">
            {icon ? (
              <div className="w-8 h-8 shrink-0 rounded-lg bg-emerald-50 border border-emerald-200/70 grid place-items-center text-emerald-700 mt-0.5">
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
