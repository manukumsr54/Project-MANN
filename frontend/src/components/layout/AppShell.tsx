import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ALL_NAV_ITEMS } from '../../lib/navigation';
import { AmbientParticles } from '../effects/AmbientParticles';
import { ClickRippleOverlay } from '../effects/ClickRippleOverlay';
import { CustomCursor } from '../effects/CustomCursor';
import { AudioDockSlot } from './AudioDockSlot';
import { GlobalFooter } from './GlobalFooter';
import { GlobalHeader } from './GlobalHeader';
import { Sidebar } from './Sidebar';

/**
 * Shared application shell wrapping all MANN routes.
 * Integrates floating smoked-glass Header, layered Sidebar panel,
 * ambient particles, custom teal pointer, and click ripples.
 */
export function AppShell() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const location = useLocation();

  // Close mobile drawer whenever route navigation occurs.
  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

  const currentNavItem = ALL_NAV_ITEMS.find(
    (item) => item.path === location.pathname,
  );
  const currentPageTitle = currentNavItem?.name ?? 'Workspace';

  return (
    <div className="mann-app-canvas relative flex min-h-screen flex-col text-text-primary">
      {/* Ambient particle background behind all content */}
      <AmbientParticles />

      {/* Global interaction overlays above UI layers (pointer-events-none) */}
      <ClickRippleOverlay />
      <CustomCursor />

      <GlobalHeader
        currentPageTitle={currentPageTitle}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebarCollapse={() =>
          setIsSidebarCollapsed((prev) => !prev)
        }
        onOpenMobileSidebar={() => setIsMobileOpen(true)}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          isMobileOpen={isMobileOpen}
          onCloseMobile={() => setIsMobileOpen(false)}
        />

        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-[1200px] flex-1 px-3 py-4 sm:px-5 lg:px-6">
            <div
              key={location.pathname}
              style={{ viewTransitionName: 'mann-workspace' }}
              className="mann-page-enter"
            >
              <Outlet />
            </div>
          </main>

          <GlobalFooter />
        </div>
      </div>

      <AudioDockSlot />
    </div>
  );
}
