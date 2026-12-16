import { ArrowRight, ArrowUpRight, Clock, Compass, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { Badge } from '../../components/common/Badge';
import { buttonClasses } from '../../components/common/Button';
import { Card, type CardVariant } from '../../components/common/Card';
import { MannLink } from '../../components/common/MannLink';
import { UTILITY_MODULES, type UtilityModuleId } from '../../lib/navigation';
import { getRecentModules } from '../../lib/recentModules';

const CARD_TONE_BY_MODULE: Record<UtilityModuleId, CardVariant> = {
  music: 'primary',
  'pdf-studio': 'midnight',
  'image-studio': 'deep',
  'knowledge-vault': 'midnight',
  'mann-write': 'primary',
  utilities: 'secondary',
};

const QUICK_ACCESS_IDS: readonly UtilityModuleId[] = [
  'music',
  'mann-write',
  'knowledge-vault',
  'utilities',
];

export function DashboardPage() {
  const recentModules = useMemo(() => getRecentModules(), []);
  const quickAccessModules = useMemo(
    () =>
      QUICK_ACCESS_IDS.map((id) =>
        UTILITY_MODULES.find((mod) => mod.id === id),
      ).filter((mod): mod is (typeof UTILITY_MODULES)[number] => mod !== undefined),
    [],
  );

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Hero Section: Natural canopy visual on right fading cleanly into #0F1F17 */}
      <section aria-labelledby="dashboard-welcome-heading">
        <div className="mann-hero rounded-2xl">
          <div className="mann-hero-media" aria-hidden="true" />
          <div className="mann-hero-scrim" aria-hidden="true" />

          <div className="relative z-10 flex min-h-[clamp(248px,28vh,300px)] flex-col justify-between gap-6 p-6 sm:p-8 lg:p-10">
            <div className="max-w-xl space-y-3">
              <p className="mann-label-text font-medium uppercase tracking-[0.14em] text-emphasis">
                Personal Digital Workspace
              </p>

              <h1
                id="dashboard-welcome-heading"
                className="mann-hero-title font-semibold"
              >
                Welcome to{' '}
                <span className="mann-gradient-text font-semibold">MANN</span>
              </h1>

              <p className="max-w-lg text-sm leading-relaxed text-text-secondary sm:text-[15px]">
                A calm, night-mode environment bringing together local audio,
                documents, visual tools, writing, and structured personal
                knowledge.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <a
                href="#workspaces"
                className={buttonClasses({ variant: 'primary', size: 'md' })}
              >
                <span>Explore Workspaces</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Horizontal Quick Access Bar */}
      <section aria-label="Quick access shortcuts">
        <div className="mann-strip-glass flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-text-secondary">
            <Zap className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Quick Access</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {quickAccessModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <MannLink
                  key={mod.id}
                  to={mod.path}
                  className="group inline-flex items-center gap-2 rounded-lg border border-border/60 bg-surface/55 px-3 py-1.5 text-xs font-medium text-text-primary transition-colors duration-200 hover:border-accent/55 hover:bg-active/45"
                >
                  <Icon
                    className="h-3.5 w-3.5 text-text-secondary transition-colors duration-200 group-hover:text-emphasis"
                    aria-hidden="true"
                  />
                  <span>{mod.name}</span>
                </MannLink>
              );
            })}
          </div>
        </div>
      </section>

      {/* Primary Utility Modules Grid */}
      <section
        id="workspaces"
        aria-labelledby="dashboard-modules-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2
              id="dashboard-modules-heading"
              className="mann-section-title font-semibold text-text-primary"
            >
              Workspaces
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary sm:text-sm">
              Dedicated tools designed to stay focused and uncluttered.
            </p>
          </div>
          <span className="mann-label-text shrink-0 whitespace-nowrap font-mono text-text-muted">
            {UTILITY_MODULES.length} modules
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {UTILITY_MODULES.map((module) => {
            const Icon = module.icon;
            const tone = CARD_TONE_BY_MODULE[module.id] ?? 'primary';

            return (
              <MannLink
                key={module.id}
                to={module.path}
                className="group block rounded-xl focus-visible:outline-none"
              >
                <Card
                  variant={tone}
                  interactive
                  className="mann-card-inner flex h-full flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="mann-card-meta">
                      <div className="mann-icon-well flex h-10 w-10 items-center justify-center rounded-lg text-emphasis group-hover:text-text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <Badge variant="secondary">{module.category}</Badge>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="mann-card-title font-semibold transition-colors duration-200 group-hover:text-emphasis">
                        {module.name}
                      </h3>
                      <p className="text-sm leading-relaxed text-text-secondary">
                        {module.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="mann-divider" aria-hidden="true" />
                    <div className="flex items-center justify-between text-xs font-medium text-text-secondary transition-colors duration-200 group-hover:text-text-primary">
                      <span>Open workspace</span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 text-text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </Card>
              </MannLink>
            );
          })}
        </div>
      </section>

      {/* Content-Driven Recently Opened Section */}
      <section aria-labelledby="recent-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2
              id="recent-heading"
              className="text-sm font-semibold text-text-primary"
            >
              Recently Opened
            </h2>
          </div>
          <span className="text-xs text-text-muted">Session history</span>
        </div>

        {recentModules.length > 0 ? (
          <div className="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/55 bg-surface/35">
            {recentModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <MannLink
                  key={mod.id}
                  to={mod.path}
                  className="group flex items-center justify-between gap-4 px-4 py-2.5 text-sm transition-colors duration-150 hover:bg-active/35"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Icon
                      className="h-4 w-4 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-text-primary">
                      {mod.name}
                    </span>
                    <span className="hidden text-xs text-text-muted sm:inline">
                      · {mod.category}
                    </span>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-text-secondary transition-colors duration-150 group-hover:text-emphasis">
                    <span>Open</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </MannLink>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-border/45 bg-background-alt/35 px-4 py-3 text-xs text-text-secondary">
            No workspaces visited yet in this session — select any module above
            to begin.
          </div>
        )}
      </section>

      {/* Secondary System Status Link with Subtle Dark Trail Texture */}
      <section aria-label="Workspace system diagnostics">
        <div className="mann-subtle-backdrop flex flex-col items-start justify-between gap-4 rounded-xl px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="mann-icon-well flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-accent">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-text-primary">
                Workspace configuration &amp; backend health
              </p>
              <p className="text-xs text-text-secondary">
                Check REST service connectivity and inspect the active design
                tokens.
              </p>
            </div>
          </div>

          <MannLink
            to="/settings"
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            <span>System Status</span>
            <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          </MannLink>
        </div>
      </section>
    </div>
  );
}
