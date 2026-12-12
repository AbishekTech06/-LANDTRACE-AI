import type { ReactNode } from "react";

export interface CardProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  actions?: ReactNode;
  interactive?: boolean;
  children: ReactNode;
  className?: string;
}

export function Card({
  eyebrow,
  title,
  description,
  actions,
  interactive = false,
  children,
  className = "",
}: CardProps) {
  const hasHeader = Boolean(eyebrow || title || description || actions);
  return (
    <section
      className={`lt-card min-w-0 overflow-hidden ${interactive ? "lt-card--interactive" : ""} ${className}`.trim()}
    >
      {hasHeader ? (
        <header className="lt-card-header">
          <div>
            {eyebrow ? <div className="lt-card-eyebrow">{eyebrow}</div> : null}
            {title ? <h2 className="lt-card-title">{title}</h2> : null}
            {description ? <p className="lt-card-description">{description}</p> : null}
          </div>
          {actions ? <div>{actions}</div> : null}
        </header>
      ) : null}
      <div className="lt-card-body">{children}</div>
    </section>
  );
}
