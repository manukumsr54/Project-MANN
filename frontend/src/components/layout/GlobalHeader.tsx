import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { MannLink, MannNavLink } from '../common/MannLink';
import { MannLogo } from '../common/MannLogo';

interface GlobalHeaderProps {
  currentPageTitle: string;
  isSidebarCollapsed: boolean;
  onToggleSidebarCollapse: () => void;
  onOpenMobileSidebar: () => void;
}

export function GlobalHeader({
  currentPageTitle,
  isSidebarCollapsed,
  onToggleSidebarCollapse,
  onOpenMobileSidebar,
}: GlobalHeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      const next = window.scrollY > 12;
      setIsScrolled((prev) => (prev === next ? prev : next));
    }

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="mann-header-frame sticky top-0 z-30 px-3 pt-2.5 sm:px-5 sm:pt-3">
      <header
        data-scrolled={isScrolled ? 'true' : 'false'}
        className="mann-header-glass flex h-13 items-center justify-between rounded-2xl px-3.5 sm:px-5 lg:h-15"
      >
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {/* Mobile navigation trigger */}
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="mann-icon-btn inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Desktop sidebar collapse toggle */}
          <button
            type="button"
            onClick={onToggleSidebarCollapse}
            aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="mann-icon-btn hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg lg:inline-flex"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <MannLink
            to="/"
            aria-label="MANN Home"
            className="inline-flex shrink-0 items-center rounded-md py-0.5 transition-opacity duration-200 hover:opacity-90"
          >
            <MannLogo size="sm" />
          </MannLink>

          <span
            className="hidden h-4 w-px shrink-0 bg-border/55 sm:inline-block"
            aria-hidden="true"
          />

          <span className="hidden truncate rounded-md border border-border/40 bg-background/45 px-2.5 py-0.5 text-xs font-medium text-text-secondary sm:inline-block">
            {currentPageTitle}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <MannNavLink
            to="/settings"
            aria-label="Settings"
            title="Settings"
            className={({ isActive }) =>
              `mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                isActive ? 'mann-icon-btn-active' : ''
              }`
            }
          >
            {({ isActive }) => (
              <Settings
                className={`h-4 w-4 ${isActive ? 'text-accent' : ''}`}
                aria-hidden="true"
              />
            )}
          </MannNavLink>

          <MannLink
            to="/settings"
            title="Personal workspace preferences"
            className="mann-icon-btn inline-flex h-8 items-center gap-2 rounded-lg px-2.5 text-xs font-medium"
          >
            <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span className="hidden md:inline text-text-primary">Personal</span>
          </MannLink>
        </div>
      </header>
    </div>
  );
}
