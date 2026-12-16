interface MannLogoProps {
  size?: 'sm' | 'md';
  showWordmark?: boolean;
  className?: string;
}

/**
 * Original geometric MANN monogram and wordmark styled with MANN theme tokens.
 */
export function MannLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: MannLogoProps) {
  const iconDimensions = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
  const wordmarkSize = size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={`${iconDimensions} shrink-0`}
      >
        <rect
          width="32"
          height="32"
          rx="8"
          style={{ fill: 'var(--color-background-deep)' }}
        />
        <rect
          x="0.75"
          y="0.75"
          width="30.5"
          height="30.5"
          rx="7.25"
          strokeWidth="1.5"
          style={{ stroke: 'var(--color-border)' }}
        />
        <path
          d="M8.5 22.5V9.5L16 17L23.5 9.5V22.5"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ stroke: 'var(--color-text-primary)' }}
        />
        <circle
          cx="16"
          cy="22.25"
          r="1.75"
          style={{ fill: 'var(--color-accent)' }}
        />
      </svg>

      {showWordmark && (
        <span
          className={`${wordmarkSize} font-semibold tracking-[0.16em] text-text-primary`}
        >
          MANN
        </span>
      )}
    </span>
  );
}
