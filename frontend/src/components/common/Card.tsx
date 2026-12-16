import type { CSSProperties, ReactNode } from 'react';

export type CardVariant = 'primary' | 'midnight' | 'secondary' | 'deep';

interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  interactive?: boolean;
  className?: string;
  style?: CSSProperties;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  primary: 'mann-surface-primary',
  midnight: 'mann-surface-midnight',
  secondary: 'mann-surface-secondary',
  deep: 'mann-surface-deep',
};

/**
 * Calm surface container with container-query readiness and controlled depth.
 */
export function Card({
  children,
  variant = 'primary',
  interactive = false,
  className = '',
  style,
}: CardProps) {
  const interactiveClasses = interactive ? 'mann-card-interactive' : '';

  return (
    <div
      style={style}
      className={`mann-card-container rounded-xl ${VARIANT_CLASSES[variant]} ${interactiveClasses} ${className}`}
    >
      {children}
    </div>
  );
}
