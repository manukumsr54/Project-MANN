import { ArrowLeft, Compass } from 'lucide-react';
import { buttonClasses } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { MannLink } from '../../components/common/MannLink';

export function NotFoundPage() {
  return (
    <Card variant="primary" className="mx-auto max-w-lg p-6 text-center sm:p-8">
      <div className="mann-icon-well mx-auto flex h-11 w-11 items-center justify-center rounded-xl text-accent">
        <Compass className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-xl font-semibold text-text-primary">
        Workspace route not found
      </h1>
      <p className="mt-2 text-sm text-text-secondary">
        The requested route does not exist in MANN Milestone 0.1.
      </p>
      <div className="mt-6">
        <MannLink
          to="/"
          className={buttonClasses({ variant: 'secondary', size: 'sm' })}
        >
          <ArrowLeft className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Return to Dashboard
        </MannLink>
      </div>
    </Card>
  );
}
