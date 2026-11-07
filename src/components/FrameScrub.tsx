"use client";
import { useEffect, useRef } from "react";

// Scroll scrubbed image sequence (Apple product page style) for an AI generated video.
// Frames: `${path}${0001..count}.${ext}`. Draws the nearest loaded frame, cover fitted.
export default function FrameScrub({ path, count, ext, progress, chapters }:
  { path: string; count: number; ext: string; progress: React.RefObject<number>; chapters: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!; const ctx = canvas.getContext("2d")!;
    const frames: HTMLImageElement[] = [];
    for (let i = 1; i <= count; i++) {
      const img = new Image();
      img.src = `${path}${String(i).padStart(4, "0")}.${ext}`;
      frames.push(img);
    }
    let last = -1, id = 0;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth * dpr, h = canvas.clientHeight * dpr;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; last = -1; }
      const p = Math.min(1, Math.max(0, (progress.current ?? 0) / Math.max(1, chapters - 1)));
      let idx = Math.round(p * (count - 1));
      while (idx > 0 && !frames[idx].complete) idx--; // fall back to the nearest loaded frame
      if (idx !== last && frames[idx].complete && frames[idx].naturalWidth) {
        const img = frames[idx];
        const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        last = idx;
      }
      id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [path, count, ext, progress, chapters]);
  return <canvas ref={ref} className="h-full w-full" aria-hidden />;
}
