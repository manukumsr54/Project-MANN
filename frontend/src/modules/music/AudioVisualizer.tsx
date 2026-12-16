import { useEffect, useRef } from 'react';
import { useAudioPlayer } from '../../app/providers/AudioPlayerContext';

const BAR_COUNT = 20;

/**
 * Subtle real-time frequency visualizer powered by Web Audio AnalyserNode.
 * Runs only while actively playing, tab is visible, and reduced-motion is off.
 */
export function AudioVisualizer() {
  const { analyserNode, isPlaying } = useAudioPlayer();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const dataArray = analyserNode
      ? new Uint8Array(analyserNode.frequencyBinCount)
      : null;

    let rafId = 0;

    function drawStaticBaseline() {
      if (!canvas || !ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const gap = 3;
      const barWidth = Math.max(2, (w - gap * (BAR_COUNT - 1)) / BAR_COUNT);

      for (let i = 0; i < BAR_COUNT; i += 1) {
        const barHeight = isPlaying ? 6 + ((i * 7) % 10) : 3;
        const x = i * (barWidth + gap);
        const y = h - barHeight;
        ctx.fillStyle = isPlaying
          ? 'rgba(46, 212, 199, 0.55)'
          : 'rgba(62, 90, 63, 0.5)';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }
    }

    function renderLoop() {
      if (!canvas || !ctx) return;
      if (!isPlaying || document.hidden || motionQuery.matches || !analyserNode || !dataArray) {
        drawStaticBaseline();
        rafId = 0;
        return;
      }

      analyserNode.getByteFrequencyData(dataArray);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const gap = 3;
      const barWidth = Math.max(2, (w - gap * (BAR_COUNT - 1)) / BAR_COUNT);
      const grad = ctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, '#0B6B6E');
      grad.addColorStop(0.55, '#0FA3A8');
      grad.addColorStop(1, '#82ECE4');
      ctx.fillStyle = grad;

      for (let i = 0; i < BAR_COUNT; i += 1) {
        const binIndex = Math.min(
          dataArray.length - 1,
          Math.floor((i / BAR_COUNT) * Math.min(dataArray.length, 24)),
        );
        const raw = dataArray[binIndex] ?? 0;
        const normalized = raw / 255;
        const barHeight = Math.max(3, Math.round(normalized * (h - 2)));
        const x = i * (barWidth + gap);
        const y = h - barHeight;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(renderLoop);
    }

    drawStaticBaseline();
    if (isPlaying && analyserNode && !motionQuery.matches && !document.hidden) {
      rafId = window.requestAnimationFrame(renderLoop);
    }

    const onVisibility = () => {
      if (document.hidden && rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && isPlaying && analyserNode && rafId === 0) {
        rafId = window.requestAnimationFrame(renderLoop);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [analyserNode, isPlaying]);

  return (
    <div className="rounded-lg border border-border/60 bg-background-alt/70 px-3 py-2">
      <canvas
        ref={canvasRef}
        width={260}
        height={32}
        aria-label="Audio frequency visualizer"
        className="h-8 w-full"
      />
    </div>
  );
}
