import type { ReactNode } from 'react';

type BadgeVariant = 'neutral' | 'accent' | 'secondary';

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    'border-border/70 bg-background-deep/75 text-text-secondary',
  accent:
    'border-accent/35 bg-active/45 text-text-primary',
  secondary:
    'border-border/60 bg-background/55 text-text-secondary transition-colors duration-200 group-hover:border-accent/40 group-hover:text-text-primary',
};

export function Badge({
  children,
  variant = 'neutral',
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
