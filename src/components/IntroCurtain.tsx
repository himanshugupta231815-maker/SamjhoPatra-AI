import { useEffect, useRef, useState } from 'react';

interface IntroCurtainProps {
  skip: boolean;
  onRevealChange: (opacity: number) => void;
  onComplete: () => void;
}

export function IntroCurtain({ skip, onRevealChange, onComplete }: IntroCurtainProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [done, setDone] = useState(skip);
  const onRevealRef = useRef(onRevealChange);
  const onCompleteRef = useRef(onComplete);
  onRevealRef.current = onRevealChange;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (skip) {
      onRevealRef.current(1);
      onCompleteRef.current();
      setDone(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onRevealRef.current(1);
      onCompleteRef.current();
      setDone(true);
      return;
    }

    let rafId = 0;
    let cancelled = false;
    const startTime = performance.now();

    // Offscreen wordmark canvas for crisp 10-slice glitch-resolve
    const wordCanvas = document.createElement('canvas');
    const wordCtx = wordCanvas.getContext('2d');

    // Deterministic pixel dissolve grid thresholds
    let cols = 0;
    let rows = 0;
    let cellSize = 12;
    let thresholds = new Float32Array(0);

    const setupGrid = (rawW: number, rawH: number) => {
      const w = Math.max(1, Number.isFinite(rawW) ? rawW : 1440);
      const h = Math.max(1, Number.isFinite(rawH) ? rawH : 900);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cellSize = w < 640 ? 10 : 13;
      cols = Math.ceil(w / cellSize);
      rows = Math.ceil(h / cellSize);
      thresholds = new Float32Array(cols * rows);

      const cx = cols / 2;
      const cy = rows / 2;
      const rx = Math.max(cols * 0.56, 1);
      const ry = Math.max(rows * 0.52, 1);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const dx = (c + 0.5 - cx) / rx;
          const dy = (r + 0.5 - cy) / ry;
          const ellipDist = Math.sqrt(dx * dx + dy * dy);
          // Deterministic hash noise
          const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
          const rand = n - Math.floor(n);
          thresholds[r * cols + c] = ellipDist * 0.68 + rand * 0.36;
        }
      }

      // Render wordmark onto offscreen canvas
      const wmW = Math.min(720, Math.max(320, w * 0.72));
      const wmH = Math.round(wmW * 0.24);
      wordCanvas.width = Math.round(wmW * dpr);
      wordCanvas.height = Math.round(wmH * dpr);
      if (wordCtx) {
        wordCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        wordCtx.clearRect(0, 0, wmW, wmH);
        const fontSize = Math.round(wmW * 0.13);
        wordCtx.font = `800 ${fontSize}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
        wordCtx.textAlign = 'center';
        wordCtx.textBaseline = 'middle';
        wordCtx.fillStyle = '#F3F0E8';
        wordCtx.fillText('SAMJHOPATRA AI', wmW / 2, wmH * 0.44);

        const subSize = Math.max(12, Math.round(fontSize * 0.22));
        wordCtx.font = `700 ${subSize}px ui-monospace, Menlo, monospace`;
        wordCtx.fillStyle = '#EDD46A';
        wordCtx.fillText('OFFICIAL DOCUMENTS · YOUR LANGUAGE', wmW / 2, wmH * 0.78);
      }
    };

    setupGrid(window.innerWidth, window.innerHeight);

    const handleResize = () => setupGrid(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', handleResize);

    const drawBackground = (w: number, h: number) => {
      const grad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.45,
        Math.min(w, h) * 0.05,
        w * 0.5,
        h * 0.48,
        Math.max(w, h) * 0.78,
      );
      grad.addColorStop(0, '#2a3b31');
      grad.addColorStop(0.58, '#1B2420');
      grad.addColorStop(1, '#141b18');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    };

    const drawWordmark = (w: number, h: number, elapsedSec: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const wmW = wordCanvas.width / dpr;
      const wmH = wordCanvas.height / dpr;
      const baseX = (w - wmW) / 2;
      const baseY = (h - wmH) / 2;

      const fadeProgress = Math.min(1, elapsedSec / 0.85);
      const jitterAmount = elapsedSec < 0.9 ? Math.pow(1 - elapsedSec / 0.9, 1.8) * 34 : 0;

      ctx.save();
      ctx.globalAlpha = fadeProgress;

      const slices = 10;
      const srcSliceH = wordCanvas.height / slices;
      const dstSliceH = wmH / slices;

      for (let i = 0; i < slices; i++) {
        const phase = Math.sin(elapsedSec * 42 + i * 2.3) + Math.cos(elapsedSec * 29 - i * 1.7);
        const offsetX = jitterAmount > 0.2 ? phase * jitterAmount * (i % 2 === 0 ? 1 : -0.85) : 0;
        ctx.drawImage(
          wordCanvas,
          0,
          i * srcSliceH,
          wordCanvas.width,
          srcSliceH,
          baseX + offsetX,
          baseY + i * dstSliceH,
          wmW,
          dstSliceH,
        );
      }
      ctx.restore();
    };

    const finishEarly = () => {
      if (cancelled) return;
      cancelled = true;
      cancelAnimationFrame(rafId);
      onRevealRef.current(1);
      onCompleteRef.current();
      setDone(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ') finishEarly();
    };
    window.addEventListener('keydown', onKeyDown);

    const frame = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - startTime) / 1000;
      const w = Math.max(1, window.innerWidth || 1440);
      const h = Math.max(1, window.innerHeight || 900);

      ctx.clearRect(0, 0, w, h);

      if (elapsedSec < 2.0) {
        drawBackground(w, h);
        drawWordmark(w, h, elapsedSec);
        onRevealRef.current(0);
      } else if (elapsedSec < 3.5) {
        const dissolveP = (elapsedSec - 2.0) / 1.5;
        const eased = dissolveP * dissolveP * (3 - 2 * dissolveP);
        onRevealRef.current(Math.min(1, eased * 1.15));

        drawBackground(w, h);
        const wordFade = Math.max(0, 1 - dissolveP * 2.1);
        if (wordFade > 0.01) {
          ctx.save();
          ctx.globalAlpha = wordFade;
          drawWordmark(w, h, 1.5);
          ctx.restore();
        }

        // Punch out square pixel cells radially from center
        const cutoff = eased * 1.25;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (thresholds[r * cols + c] < cutoff) {
              ctx.clearRect(c * cellSize, r * cellSize, cellSize + 0.5, cellSize + 0.5);
            }
          }
        }
      } else {
        finishEarly();
        return;
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [skip]);

  if (done) return null;

  return (
    <canvas
      id="intro"
      ref={canvasRef}
      data-testid="intro-curtain"
      aria-hidden="true"
      onClick={() => {
        onRevealChange(1);
        onComplete();
        setDone(true);
      }}
      className="fixed inset-0 z-[100] cursor-pointer"
    />
  );
}
