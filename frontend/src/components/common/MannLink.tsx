import { type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import {
  Link,
  NavLink,
  useNavigate,
  type LinkProps,
  type NavLinkProps,
  type To,
} from 'react-router';

function isPlainLeftClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey
  );
}

function shouldUseViewTransition(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  const hasApi = typeof document.startViewTransition === 'function';
  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  return hasApi && !reducedMotion;
}

function useViewTransitionHandler(
  to: To,
  target?: string,
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void,
) {
  const navigate = useNavigate();

  return (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (target && target !== '_self') return;
    if (!isPlainLeftClick(event) || !shouldUseViewTransition()) return;

    event.preventDefault();
    document.startViewTransition(() => {
      flushSync(() => {
        navigate(to);
      });
    });
  };
}

/**
 * Progressive-enhancement Link supporting smooth View Transitions API
 * on supported browsers with instant React Router fallback.
 */
export function MannLink({ to, target, onClick, ...props }: LinkProps) {
  const handleClick = useViewTransitionHandler(to, target, onClick);
  return <Link to={to} target={target} onClick={handleClick} {...props} />;
}

export function MannNavLink({ to, target, onClick, ...props }: NavLinkProps) {
  const handleClick = useViewTransitionHandler(to, target, onClick);
  return <NavLink to={to} target={target} onClick={handleClick} {...props} />;
}
