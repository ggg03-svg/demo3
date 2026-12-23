"use client";
import { useEffect, useRef } from "react";

const GAP = 22, MAX = 3.6, LEVELS = 6;

/** Halftone of gold dots: fine in the top left, fuller towards the bottom right, with slow waves of light passing through. */
export function DotField({ className }: { className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, ctx = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, frame = 0, last = 0, seen = true;

    const draw = (ms: number) => {
      const t = ms / 1000;
      const paths = Array.from({ length: LEVELS }, () => new Path2D());
      ctx.clearRect(0, 0, w, h);
      for (let row = 0, y = GAP / 2; y < h + GAP; row++, y += GAP) {
        for (let x = row % 2 ? GAP : GAP / 2; x < w + GAP; x += GAP) {
          const grow = Math.min(1, Math.max(0, (x / w + y / h - 0.45) / 1.35));
          const wave = 0.5 + 0.5 * Math.sin((x + y * 1.4) / 150 - t * 1.1) * Math.cos((x - y) / 260 + t * 0.45);
          const r = MAX * grow * (0.6 + 0.55 * wave);
          if (r < 0.35) continue;
          const p = paths[Math.min(LEVELS - 1, Math.floor(wave * LEVELS))];
          p.moveTo(x + r, y);
          p.arc(x, y, r, 0, Math.PI * 2);
        }
      }
      paths.forEach((p, i) => {
        const k = i / (LEVELS - 1);
        // deep gold in the shade, pale champagne on the crest of the wave
        ctx.fillStyle = `rgb(${Math.round(160 + 72 * k)} ${Math.round(128 + 78 * k)} ${Math.round(78 + 72 * k)} / ${0.1 + 0.26 * k * k})`;
        ctx.fill(p);
      });
    };
    const loop = (ms: number) => {
      frame = requestAnimationFrame(loop);
      if (!seen || ms - last < 33) return; // 30 frames a second is plenty for a slow shimmer
      last = ms;
      draw(ms);
    };
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(last);
    };

    const resize = new ResizeObserver(size);
    resize.observe(canvas);
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    view.observe(canvas);
    size();
    if (!still) frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); view.disconnect(); };
  }, []);
  return <canvas ref={ref} aria-hidden className={`pointer-events-none size-full ${className}`} />;
}
