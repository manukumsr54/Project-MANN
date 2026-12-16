import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  badge?: ReactNode;
}

export function PageHeader({
  title,
  description,
  icon: Icon,
  badge,
}: PageHeaderProps) {
  return (
    <header className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="mann-icon-well flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-emphasis">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="mann-section-title font-semibold text-text-primary">
              {title}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
              {description}
            </p>
          </div>
        </div>

        {badge && <div className="shrink-0 sm:pt-0.5">{badge}</div>}
      </div>

      <div className="mann-divider" aria-hidden="true" />
    </header>
  );
}
