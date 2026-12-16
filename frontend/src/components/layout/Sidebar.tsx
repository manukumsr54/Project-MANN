import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useAudioPlayer } from '../../app/providers/AudioPlayerContext';
import {
  PRIMARY_NAV_ITEMS,
  SETTINGS_NAV_ITEM,
  type NavigationItem,
} from '../../lib/navigation';
import { MannNavLink } from '../common/MannLink';
import { MannLogo } from '../common/MannLogo';

interface SidebarProps {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

function SidebarNavItem({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavigationItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <MannNavLink
      to={item.path}
      end={item.path === '/'}
      onClick={onNavigate}
      title={collapsed ? item.name : undefined}
      className={({ isActive }) =>
        `mann-nav-item group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
          collapsed ? 'justify-center px-0' : ''
        } ${isActive ? 'mann-nav-item-active' : 'text-text-secondary'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && !collapsed && (
            <span
              className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-accent shadow-[0_0_8px_rgba(46,212,199,0.55)]"
              aria-hidden="true"
            />
          )}
          <Icon
            className={`h-4 w-4 shrink-0 transition-all duration-200 ${
              isActive
                ? 'text-accent'
                : 'text-text-secondary group-hover:translate-x-0.5 group-hover:text-emphasis'
            }`}
            aria-hidden="true"
          />
          {!collapsed && (
            <span className="truncate transition-transform duration-200 group-hover:translate-x-0.5">
              {item.name}
            </span>
          )}
          {!collapsed && isActive && (
            <span
              className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-emphasis shadow-[0_0_6px_rgba(130,236,228,0.65)]"
              aria-hidden="true"
            />
          )}
        </>
      )}
    </MannNavLink>
  );
}

function SidebarContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <div className="space-y-2">
        {!collapsed && (
          <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-text-muted">
            Workspace
          </p>
        )}
        <nav aria-label="Main modules" className="space-y-1">
          {PRIMARY_NAV_ITEMS.map((item) => (
            <SidebarNavItem
              key={item.id}
              item={item}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </nav>
      </div>

      <div className="space-y-3 pt-3">
        <div className="mann-divider" aria-hidden="true" />
        <SidebarNavItem
          item={SETTINGS_NAV_ITEM}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      </div>
    </div>
  );
}

export function Sidebar({
  isCollapsed,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { isDockVisible } = useAudioPlayer();

  useEffect(() => {
    if (!isMobileOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop persistent floating dark-glass sidebar panel */}
      <aside
        aria-label="Primary workspace navigation"
        className={`mann-sidebar-panel hidden shrink-0 rounded-2xl transition-[width,height] duration-200 lg:sticky lg:top-[84px] lg:z-20 lg:my-4 lg:ml-5 lg:flex lg:flex-col ${
          isDockVisible ? 'lg:h-[calc(100vh-176px)]' : 'lg:h-[calc(100vh-100px)]'
        } ${
          isCollapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        <SidebarContent collapsed={isCollapsed} />
      </aside>

      {/* Adaptive mobile navigation drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-background-alt/80 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="mann-sidebar-panel relative z-10 flex h-full w-64 flex-col rounded-r-2xl">
            <div className="flex h-14 items-center justify-between border-b border-border/50 px-4">
              <MannLogo size="sm" />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <SidebarContent collapsed={false} onNavigate={onCloseMobile} />
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
