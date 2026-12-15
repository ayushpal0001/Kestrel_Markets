"use client";

import { useEffect, useRef } from "react";

export type Candle = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
};

export function PriceChart({
  candles,
  livePrice,
  expiryAt,
  expiryLabel,
}: {
  candles: Candle[];
  livePrice?: number;
  expiryAt?: string | null;
  expiryLabel?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const draw = (width: number, height: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const pad = { top: 12, right: 14, bottom: 20, left: 14 };
      const plotW = Math.max(10, width - pad.left - pad.right);
      const plotH = Math.max(10, height - pad.top - pad.bottom);
      const data = candles.slice(-240);
      if (data.length === 0 && !livePrice) return;

      const prices = data.flatMap((c) => [c.high, c.low]);
      if (livePrice) prices.push(livePrice);
      let min = Math.min(...prices);
      let max = Math.max(...prices);
      if (max === min) {
        min -= 1;
        max += 1;
      }
      const margin = (max - min) * 0.08;
      min -= margin;
      max += margin;

      const xFor = (index: number) => pad.left + (data.length <= 1 ? plotW / 2 : (index / (data.length - 1)) * plotW);
      const yFor = (price: number) => pad.top + (1 - (price - min) / (max - min)) * plotH;

      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i += 1) {
        const y = pad.top + (plotH / 4) * i;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
      }

      const candleWidth = Math.max(1, Math.min(12, (plotW / Math.max(data.length, 1)) * 0.62));
      data.forEach((candle, index) => {
        const x = xFor(index) - candleWidth / 2;
        const up = candle.close >= candle.open;
        ctx.strokeStyle = up ? "rgba(34,197,94,0.9)" : "rgba(239,68,68,0.9)";
        ctx.fillStyle = ctx.strokeStyle;
        ctx.lineWidth = 1;
        const yOpen = yFor(candle.open);
        const yClose = yFor(candle.close);
        const yHigh = yFor(candle.high);
        const yLow = yFor(candle.low);
        ctx.beginPath();
        ctx.moveTo(x + candleWidth / 2, yHigh);
        ctx.lineTo(x + candleWidth / 2, yLow);
        ctx.stroke();
        const bodyTop = Math.min(yOpen, yClose);
        const bodyBottom = Math.max(yOpen, yClose);
        ctx.fillRect(x, bodyTop, Math.max(1, candleWidth), Math.max(1, bodyBottom - bodyTop));
      });

      if (livePrice) {
        const y = yFor(livePrice);
        ctx.strokeStyle = "rgba(96,165,250,0.9)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#93C5FD";
        ctx.font = "11px Inter, sans-serif";
        ctx.fillText(livePrice.toFixed(5), pad.left + plotW - 58, Math.max(12, y - 5));
      }

      if (expiryAt && expiryAt !== "") {
        const expiry = Date.parse(expiryAt);
        if (!Number.isNaN(expiry) && expiry > Date.now()) {
          const x = pad.left + plotW - 18;
          ctx.strokeStyle = "rgba(245,185,66,0.85)";
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(x, pad.top);
          ctx.lineTo(x, pad.top + plotH);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#F5B942";
          ctx.font = "10px Inter, sans-serif";
          ctx.fillText(expiryLabel ?? "EXPIRY", x - 4, pad.top + 10);
        }
      }

      ctx.fillStyle = "rgba(139,151,171,0.9)";
      ctx.font = "10px Inter, sans-serif";
      const last = data[data.length - 1];
      if (last) {
        const label = new Date(last.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        ctx.fillText(label, pad.left, height - 5);
      }
      ctx.fillText("Kestrel simulated feed", pad.left + plotW - 132, height - 5);
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      draw(rect.width, rect.height);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [candles, livePrice, expiryAt, expiryLabel]);

  return (
    <div ref={wrapRef} className="h-full w-full">
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  );
}