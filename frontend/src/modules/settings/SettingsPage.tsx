import { RefreshCw, Server, Settings } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { PageHeader } from '../../components/common/PageHeader';
import { fetchHealthStatus, type HealthResponse } from '../../lib/api';

type HealthState =
  | { status: 'loading' }
  | { status: 'connected'; data: HealthResponse }
  | { status: 'error'; message: string };

const DESIGN_TOKENS = [
  { name: 'Primary Background', token: '--color-background', hex: '#0F1F17' },
  { name: 'Header & Input Dark', token: '--color-background-alt', hex: '#0F172A' },
  { name: 'Deep Section Surface', token: '--color-background-deep', hex: '#062C30' },
  { name: 'Primary Card Surface', token: '--color-surface', hex: '#1E3A2E' },
  { name: 'Secondary Card Surface', token: '--color-surface-secondary', hex: '#3D4337' },
  { name: 'Primary Action Teal', token: '--color-primary', hex: '#0FA3A8' },
  { name: 'Active Navigation Teal', token: '--color-active', hex: '#0B6B6E' },
  { name: 'Active Indicator / Focus', token: '--color-accent', hex: '#2ED4C7' },
  { name: 'Bright Aqua Emphasis', token: '--color-emphasis', hex: '#82ECE4' },
  { name: 'Primary Text', token: '--color-text-primary', hex: '#D9FAF6' },
  { name: 'Secondary Text', token: '--color-text-secondary', hex: '#C7CBB8' },
  { name: 'Soft Highlight', token: '--color-highlight-soft', hex: '#EDE9FE' },
] as const;

export function SettingsPage() {
  const [health, setHealth] = useState<HealthState>({ status: 'loading' });

  const checkHealth = useCallback(async (signal?: AbortSignal) => {
    setHealth({ status: 'loading' });
    try {
      const data = await fetchHealthStatus(signal);
      setHealth({ status: 'connected', data });
    } catch (error) {
      if (signal?.aborted) return;
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to reach backend /api/health endpoint.';
      setHealth({ status: 'error', message });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  return (
    <section aria-labelledby="settings-heading" className="space-y-6">
      <PageHeader
        title="Settings"
        description="Workspace environment diagnostics, backend connectivity, and design token reference."
        icon={Settings}
        badge={
          <Badge variant="neutral">
            <span
              className="h-1.5 w-1.5 rounded-full bg-accent"
              aria-hidden="true"
            />
            Milestone 0.1
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Live Backend Health Status */}
        <Card variant="primary" className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="mann-icon-well flex h-8 w-8 items-center justify-center rounded-lg text-accent">
                <Server className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2
                id="settings-heading"
                className="text-base font-semibold text-text-primary"
              >
                Backend Service Status
              </h2>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => void checkHealth()}
              disabled={health.status === 'loading'}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  health.status === 'loading'
                    ? 'animate-spin text-accent'
                    : 'text-emphasis'
                }`}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>

          <p className="mt-2.5 text-xs text-text-secondary">
            Reads <code className="font-mono text-emphasis">/api/health</code>{' '}
            through the Vite development proxy.
          </p>

          <div className="mt-5 rounded-xl border border-border/65 bg-background-alt/85 p-4">
            {health.status === 'loading' && (
              <p className="text-sm text-text-secondary">
                Checking backend connection...
              </p>
            )}

            {health.status === 'error' && (
              <div className="space-y-1.5 rounded-lg border border-error-border bg-error-bg p-3">
                <p className="text-sm font-medium text-error">
                  Backend unreachable
                </p>
                <p className="text-xs text-text-secondary">{health.message}</p>
                <p className="text-xs text-text-secondary">
                  Start the backend server on{' '}
                  <code className="font-mono text-text-primary">
                    127.0.0.1:3001
                  </code>{' '}
                  with <code className="font-mono text-text-primary">npm run dev</code>.
                </p>
              </div>
            )}

            {health.status === 'connected' && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                <div>
                  <dt className="text-text-muted">Status</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-emphasis">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-accent"
                      aria-hidden="true"
                    />
                    {health.data.status.toUpperCase()}
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">Service</dt>
                  <dd className="mt-0.5 font-mono text-text-primary">
                    {health.data.service}
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">Version</dt>
                  <dd className="mt-0.5 font-mono text-text-primary">
                    {health.data.version} (Milestone {health.data.milestone})
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">Environment</dt>
                  <dd className="mt-0.5 font-mono text-text-primary">
                    {health.data.environment}
                  </dd>
                </div>
                <div className="col-span-2 pt-1">
                  <div className="mann-divider mb-2.5" aria-hidden="true" />
                  <dt className="text-text-muted">Database</dt>
                  <dd className="mt-0.5 text-text-secondary">
                    {health.data.database.configured ? (
                      <>
                        Active:{' '}
                        <span className="font-mono uppercase text-emphasis">
                          {health.data.database.engine ?? 'sqlite'}
                        </span>{' '}
                        · Planned migration:{' '}
                        <span className="font-mono uppercase text-text-primary">
                          {health.data.database.plannedEngine}
                        </span>
                      </>
                    ) : (
                      <>
                        Not configured yet · Planned:{' '}
                        <span className="font-mono uppercase text-text-primary">
                          {health.data.database.plannedEngine}
                        </span>
                      </>
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </div>
        </Card>

        {/* Visual Identity & Design System Tokens */}
        <Card variant="midnight" className="p-6">
          <h2 className="text-base font-semibold text-text-primary">
            Visual Design System
          </h2>
          <p className="mt-1 text-xs text-text-secondary">
            Night-mode teal &amp; forest tokens defined in{' '}
            <code className="font-mono text-emphasis">styles/tokens.css</code>.
          </p>

          <ul className="mt-4 space-y-2">
            {DESIGN_TOKENS.map((item) => (
              <li
                key={item.token}
                className="group flex items-center justify-between gap-3 rounded-lg border border-border/55 bg-background-alt/75 px-3 py-2 text-xs transition-colors duration-150 hover:border-accent/45 hover:bg-background-deep/55"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-4 w-4 shrink-0 rounded border border-text-muted/75 ring-1 ring-inset ring-text-primary/15 transition-transform duration-150 group-hover:scale-105"
                    style={{ backgroundColor: `var(${item.token})` }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-text-primary">{item.name}</span>
                </div>
                <code className="shrink-0 font-mono text-text-secondary transition-colors duration-150 group-hover:text-emphasis">
                  {item.hex}
                </code>
              </li>
            ))}
          </ul>

          <p className="mt-4 text-xs leading-relaxed text-text-secondary">
            Persistent user preferences and module settings will be implemented
            in subsequent milestones alongside database persistence.
          </p>
        </Card>
      </div>
    </section>
  );
}
