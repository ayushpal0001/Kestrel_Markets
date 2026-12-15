"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export function MiniChart({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let head = 0;
    let last = 0;

    // Deterministic-ish walk so the hero chart feels alive without fake precision.
    const points: number[] = [];
    let value = 100;
    for (let i = 0; i < 140; i += 1) {
      value += (Math.random() - 0.46) * 1.8;
      points.push(value);
    }
    const min = Math.min(...points);
    const max = Math.max(...points);
    const range = Math.max(1, max - min);

    const draw = (progress: number) => {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i += 1) {
        const y = (height / 5) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      const xFor = (index: number) => (index / (points.length - 1)) * width;
      const yFor = (value: number) => height - 12 - ((value - min) / range) * (height - 28);

      const visible = Math.max(2, Math.round(points.length * progress));
      const linePath = new Path2D();
      const areaPath = new Path2D();
      linePath.moveTo(xFor(0), yFor(points[0]));
      areaPath.moveTo(xFor(0), yFor(points[0]));
      for (let i = 1; i < visible; i += 1) {
        linePath.lineTo(xFor(i), yFor(points[i]));
        areaPath.lineTo(xFor(i), yFor(points[i]));
      }
      linePath.lineTo(xFor(visible - 1), height);
      areaPath.lineTo(xFor(0), height);
      areaPath.closePath();

      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, "rgba(34,197,94,0.24)");
      gradient.addColorStop(1, "rgba(34,197,94,0)");
      ctx.fillStyle = gradient;
      ctx.fill(areaPath);

      ctx.strokeStyle = "#22C55E";
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(34,197,94,0.55)";
      ctx.shadowBlur = 14;
      ctx.stroke(linePath);
      ctx.shadowBlur = 0;

      if (visible > 2) {
        const lastX = xFor(visible - 1);
        const lastY = yFor(points[visible - 1]);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(reduced ? 1 : head / 140);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    if (reduced) return;

    const loop = (time: number) => {
      if (!last) last = time;
      const delta = time - last;
      last = time;
      if (delta > 60) {
        head = Math.min(points.length - 1, head + delta / 90);
        draw(head / (points.length - 1));
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={cn("h-full w-full", className)} />;
}