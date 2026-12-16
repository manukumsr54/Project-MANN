import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  baseAlpha: number;
  color: string;
  luminous: boolean;
}

const PARTICLE_COLORS = [
  '#D9FAF6', // pale mint-white
  '#EDE9FE', // soft white highlight
  '#C7CBB8', // sage-white
  '#82ECE4', // light aqua accent
] as const;

function createParticle(width: number, height: number, randomY: boolean): Particle {
  const depth = 0.35 + Math.random() * 0.65;
  const luminous = Math.random() < 0.18;
  const color = luminous
    ? '#82ECE4'
    : PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)] ?? '#D9FAF6';

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -8 - Math.random() * 20,
    radius: (0.7 + depth * 0.9) * (luminous ? 1.1 : 1),
    speedY: 12 + depth * 20,
    swayAmp: 3 + Math.random() * 6,
    swayFreq: 0.35 + Math.random() * 0.5,
    phase: Math.random() * Math.PI * 2,
    baseAlpha: luminous ? 0.32 + depth * 0.16 : 0.14 + depth * 0.22,
    color,
    luminous,
  };
}

/**
 * Low-density, subtle Canvas falling-particle layer across all MANN routes.
 * Respects prefers-reduced-motion and pauses automatically when the tab is hidden.
 */
export function AmbientParticles() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: Particle[] = [];
    let rafId = 0;
    let lastTime = 0;
    let elapsed = 0;

    function computeCount(w: number, h: number): number {
      return Math.min(28, Math.max(10, Math.floor((w * h) / 56000)));
    }

    function resize() {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = computeCount(width, height);
      if (particles.length === 0) {
        particles = Array.from({ length: targetCount }, () =>
          createParticle(width, height, true),
        );
      } else if (particles.length < targetCount) {
        while (particles.length < targetCount) {
          particles.push(createParticle(width, height, true));
        }
      } else if (particles.length > targetCount) {
        particles.length = targetCount;
      }
    }

    function drawFrame(now: number) {
      if (!ctx) return;
      if (reducedMotion || document.hidden) {
        rafId = 0;
        return;
      }

      if (lastTime === 0) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      const edgeFade = 72;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!p) continue;

        p.y += p.speedY * dt;
        const drawX = p.x + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;

        if (p.y > height + 10) {
          p.y = -8;
          p.x = Math.random() * width;
          continue;
        }

        let alpha = p.baseAlpha;
        if (p.y < edgeFade) {
          alpha *= Math.max(0, p.y / edgeFade);
        } else if (p.y > height - edgeFade) {
          alpha *= Math.max(0, (height - p.y) / edgeFade);
        }

        if (alpha <= 0.01) continue;

        ctx.fillStyle = p.color;

        if (p.luminous) {
          ctx.globalAlpha = alpha * 0.16;
          ctx.beginPath();
          ctx.arc(drawX, p.y, p.radius * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(drawX, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(drawFrame);
    }

    function startLoop() {
      if (reducedMotion || document.hidden || rafId !== 0) return;
      lastTime = 0;
      rafId = window.requestAnimationFrame(drawFrame);
    }

    function stopLoop() {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    }

    function handleMotionChange(event: MediaQueryListEvent) {
      reducedMotion = event.matches;
      if (reducedMotion) {
        stopLoop();
        ctx?.clearRect(0, 0, width, height);
      } else {
        startLoop();
      }
    }

    resize();
    if (!reducedMotion) {
      startLoop();
    }

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      stopLoop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1]"
    />
  );
}
