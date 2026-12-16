export function GlobalFooter() {
  return (
    <footer className="relative z-10 mt-auto">
      <div className="mann-divider" aria-hidden="true" />
      <div className="mx-auto flex w-full max-w-[1200px] flex-col items-start justify-between gap-2 px-3 py-4 text-xs text-text-muted sm:flex-row sm:items-center sm:px-5 lg:px-6">
        <div className="flex items-center gap-2">
          <span className="font-semibold tracking-[0.14em] text-text-secondary">
            MANN
          </span>
          <span aria-hidden="true" className="text-border">
            ·
          </span>
          <span>Personal Digital Workspace</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-text-muted">
            v0.1.0
          </span>
          <span aria-hidden="true" className="text-border">
            ·
          </span>
          <span>© 2026 MANN</span>
        </div>
      </div>
    </footer>
  );
}
