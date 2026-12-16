import { useCallback, useEffect, useRef, useState } from 'react';

interface RippleInstance {
  id: number;
  x: number;
  y: number;
}

const MAX_RIPPLES = 8;
const RIPPLE_DURATION_MS = 460;

/**
 * Renders subtle, non-blocking teal-and-dark-green click ripples anywhere in MANN.
 */
export function ClickRippleOverlay() {
  const [ripples, setRipples] = useState<RippleInstance[]>([]);
  const nextIdRef = useRef(1);

  const removeRipple = useCallback((id: number) => {
    setRipples((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    function handlePointerDown(event: PointerEvent) {
      if (motionQuery.matches) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      const id = nextIdRef.current++;
      const ripple: RippleInstance = {
        id,
        x: event.clientX,
        y: event.clientY,
      };

      setRipples((prev) => [...prev.slice(-(MAX_RIPPLES - 1)), ripple]);

      window.setTimeout(() => {
        removeRipple(id);
      }, RIPPLE_DURATION_MS + 40);
    }

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [removeRipple]);

  if (ripples.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9998] overflow-hidden"
    >
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          onAnimationEnd={() => removeRipple(ripple.id)}
          className="mann-click-ripple"
          style={{
            left: `${ripple.x}px`,
            top: `${ripple.y}px`,
          }}
        />
      ))}
    </div>
  );
}
