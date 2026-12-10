import React from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { buttonClasses, type ButtonSize, type ButtonVariant } from './Button';

export interface ButtonLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** An app route such as "/tasks/new" (the app uses a hash router). */
  to: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
}

/**
 * A link that looks like a button: one element and one tab stop, instead of a Button nested in
 * a Link (invalid nesting, two tab stops). Use it for navigation ("New task", "New Project");
 * use Button for actions. Outside a router (static rendering) it falls back to a hash link.
 */
export const ButtonLink: React.FC<ButtonLinkProps> = ({
  to,
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  children,
  ...props
}) => {
  const routed = useInRouterContext();
  const content = (
    <>
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </>
  );
  const classes = buttonClasses(variant, size, className);
  return routed ? (
    <Link to={to} className={classes} {...props}>
      {content}
    </Link>
  ) : (
    <a href={`#${to}`} className={classes} {...props}>
      {content}
    </a>
  );
};
