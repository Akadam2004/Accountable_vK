import type { HTMLAttributes, ReactNode } from "react";

type Props = HTMLAttributes<HTMLElement> & {
  title?: ReactNode;
  titleId?: string;
  actions?: ReactNode;
  as?: "section" | "aside" | "div";
};

/** A white panel with 12px corners and no outline (spec 4.4). */
export function Panel({
  title,
  titleId,
  actions,
  as: Tag = "section",
  className,
  children,
  ...rest
}: Props) {
  return (
    <Tag
      className={`panel${className ? ` ${className}` : ""}`}
      aria-labelledby={title ? titleId : undefined}
      {...rest}
    >
      {(title || actions) && (
        <div className="panel__head">
          {title && <h2 id={titleId}>{title}</h2>}
          {actions && <div className="panel__actions">{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}
