import { ArrowLeft, Layers } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import type { UtilityModuleDefinition } from '../../lib/navigation';
import { recordRecentModule } from '../../lib/recentModules';
import { Badge } from './Badge';
import { buttonClasses } from './Button';
import { Card } from './Card';
import { MannLink } from './MannLink';
import { PageHeader } from './PageHeader';

interface ModuleWorkspaceProps {
  module: UtilityModuleDefinition;
  architectureNote?: string;
  children?: ReactNode;
}

/**
 * Dedicated empty-state workspace frame shared across Milestone 0.1 modules.
 * Prioritises solid calm dark surfaces and clear reading contrast.
 */
export function ModuleWorkspace({
  module,
  architectureNote,
  children,
}: ModuleWorkspaceProps) {
  const Icon = module.icon;

  useEffect(() => {
    recordRecentModule(module.id);
  }, [module.id]);

  return (
    <section aria-labelledby={`module-title-${module.id}`} className="space-y-6">
      <PageHeader
        title={module.name}
        description={module.description}
        icon={Icon}
        badge={
          <Badge variant="neutral">
            <span
              className="h-1.5 w-1.5 rounded-full bg-accent"
              aria-hidden="true"
            />
            Milestone 0.1 · Shell Ready
          </Badge>
        }
      />

      <Card variant="primary" className="p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-emphasis">
              <Layers className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Workspace Status</span>
            </div>
            <h2
              id={`module-title-${module.id}`}
              className="text-lg font-semibold text-text-primary"
            >
              {module.name} workspace is initialized
            </h2>
            <p className="text-sm leading-relaxed text-text-secondary">
              This dedicated route and shell container are ready. Actual{' '}
              {module.name} workflows, API endpoints, and interactive controls are
              intentionally deferred and will be implemented in subsequent
              milestones.
            </p>
            {architectureNote && (
              <p className="rounded-lg border border-border/65 bg-background-alt/75 px-3.5 py-2.5 text-xs leading-relaxed text-text-secondary">
                {architectureNote}
              </p>
            )}
          </div>

          <Card variant="secondary" className="w-full p-4 lg:max-w-sm">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-text-primary">
              Planned in Upcoming Milestones
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              {module.plannedCapabilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    aria-hidden="true"
                  />
                  <span className="text-text-secondary">{item}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {children && <div className="mt-6">{children}</div>}

        <div className="mt-6 space-y-4">
          <div className="mann-divider" aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-text-secondary">
              Module category:{' '}
              <span className="font-medium text-text-primary">
                {module.category}
              </span>
            </span>
            <MannLink
              to="/"
              className={buttonClasses({ variant: 'secondary', size: 'sm' })}
            >
              <ArrowLeft className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Back to Dashboard
            </MannLink>
          </div>
        </div>
      </Card>
    </section>
  );
}
