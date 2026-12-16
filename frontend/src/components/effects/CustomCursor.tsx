import { useEffect, useRef } from 'react';

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], summary, label[for], [data-interactive="true"]';
const TEXT_INPUT_SELECTOR =
  'input, textarea, select, [contenteditable="true"]';

/**
 * Custom subtle glowing teal pointer dot for fine-pointer desktop devices.
 * Automatically disables on touch devices and reduced-motion setups, and yields
 * cleanly to native I-beam text cursors inside inputs/editable regions.
 */
export function CustomCursor() {
  const cursorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (!pointerQuery.matches || motionQuery.matches) {
      return;
    }

    const rootEl = document.documentElement;
    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let visible = false;
    let hoveringInteractive = false;
    let hoveringTextInput = false;
    let pressed = false;
    let rafId = 0;

    function syncClasses() {
      const el = cursorRef.current;
      if (!el) return;

      el.dataset.visible = visible && !hoveringTextInput ? 'true' : 'false';
      el.dataset.interactive = hoveringInteractive ? 'true' : 'false';
      el.dataset.pressed = pressed ? 'true' : 'false';
    }

    function tick() {
      const el = cursorRef.current;
      if (!el) {
        rafId = 0;
        return;
      }

      const dx = targetX - currentX;
      const dy = targetY - currentY;

      if (Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2) {
        currentX = targetX;
        currentY = targetY;
        el.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
        rafId = 0;
        return;
      }

      currentX += dx * 0.34;
      currentY += dy * 0.34;
      el.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
      rafId = window.requestAnimationFrame(tick);
    }

    function scheduleTick() {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function updateHoverState(target: EventTarget | null) {
      if (!(target instanceof Element)) {
        hoveringInteractive = false;
        hoveringTextInput = false;
        syncClasses();
        return;
      }

      hoveringTextInput = Boolean(target.closest(TEXT_INPUT_SELECTOR));
      hoveringInteractive = !hoveringTextInput && Boolean(target.closest(INTERACTIVE_SELECTOR));
      syncClasses();
    }

    function handlePointerMove(event: PointerEvent) {
      if (event.pointerType === 'touch') {
        rootEl.classList.remove('mann-custom-cursor-active');
        visible = false;
        syncClasses();
        return;
      }

      if (!rootEl.classList.contains('mann-custom-cursor-active')) {
        rootEl.classList.add('mann-custom-cursor-active');
      }

      if (!visible) {
        currentX = event.clientX;
        currentY = event.clientY;
      }

      targetX = event.clientX;
      targetY = event.clientY;
      visible = true;
      updateHoverState(event.target);
      scheduleTick();
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      pressed = true;
      syncClasses();
    }

    function handlePointerUp() {
      pressed = false;
      syncClasses();
    }

    function handleMouseLeave() {
      visible = false;
      pressed = false;
      syncClasses();
    }

    function handleEnvironmentChange() {
      if (!pointerQuery.matches || motionQuery.matches) {
        rootEl.classList.remove('mann-custom-cursor-active');
        visible = false;
        syncClasses();
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', handleMouseLeave);
    pointerQuery.addEventListener('change', handleEnvironmentChange);
    motionQuery.addEventListener('change', handleEnvironmentChange);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      rootEl.classList.remove('mann-custom-cursor-active');
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave);
      pointerQuery.removeEventListener('change', handleEnvironmentChange);
      motionQuery.removeEventListener('change', handleEnvironmentChange);
    };
  }, []);

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      data-visible="false"
      data-interactive="false"
      data-pressed="false"
      className="mann-cursor"
    >
      <span className="mann-cursor-halo" />
      <span className="mann-cursor-core" />
    </div>
  );
}
