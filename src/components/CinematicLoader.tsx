"use client";

import React, { useEffect, useRef, useState } from "react";

interface CinematicLoaderProps {
  progress: number;
  ready: boolean;
  onComplete: () => void;
}

function toPersianDigits(num: number): string {
  const map = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return String(Math.round(num))
    .padStart(2, "0")
    .split("")
    .map((c) => map[Number(c)] ?? c)
    .join("");
}

export default function CinematicLoader({
  progress,
  ready,
  onComplete,
}: CinematicLoaderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [dissolving, setDissolving] = useState(false);
  const [hidden, setHidden] = useState(false);
  const progressRef = useRef(0);
  const dissolvingRef = useRef(false);
  const completedRef = useRef(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setDisplayProgress((prev) => {
        const target = ready ? 100 : Math.min(96, progress);
        if (prev >= target) return prev;
        const step = Math.max(1.8, (target - prev) * 0.22);
        const next = Math.min(target, prev + step);
        progressRef.current = next;
        return next;
      });
    }, 30);
    return () => clearInterval(interval);
  }, [progress, ready]);

  useEffect(() => {
    if (ready && displayProgress >= 99.0 && !completedRef.current) {
      completedRef.current = true;
      setDissolving(true);
      dissolvingRef.current = true;
      window.setTimeout(() => {
        setHidden(true);
        onComplete();
      }, 920);
    }
  }, [ready, displayProgress, onComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth * Math.min(window.devicePixelRatio, 2);
      canvas.height = window.innerHeight * Math.min(window.devicePixelRatio, 2);
      ctx.setTransform(
        Math.min(window.devicePixelRatio, 2),
        0,
        0,
        Math.min(window.devicePixelRatio, 2),
        0,
        0
      );
    };
    resize();
    window.addEventListener("resize", resize);

    const N = 920;
    const particles = Array.from({ length: N }, (_, i) => {
      const angle = (i / N) * Math.PI * 2 + Math.random() * 0.4;
      const ringBand = i % 3;
      const targetR = ringBand === 0 ? 115 : ringBand === 1 ? 158 : 196;
      const scatterR = 260 + Math.random() * 440;
      return {
        angle,
        targetR: targetR + (Math.random() - 0.5) * 14,
        scatterR,
        speed: (0.002 + Math.random() * 0.0035) * (ringBand === 1 ? -1 : 1),
        size: 0.7 + Math.random() * 1.9,
        alpha: 0.25 + Math.random() * 0.7,
        warm: Math.random(),
        drift: Math.random() * Math.PI * 2,
      };
    });

    let raf = 0;
    let dissolveT = 0;

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.46;
      const pNorm = Math.min(1, progressRef.current / 100);
      const easeP = 1 - Math.pow(1 - pNorm, 2.6);

      if (dissolvingRef.current) {
        dissolveT = Math.min(1, dissolveT + 0.025);
      }

      for (let i = 0; i < N; i++) {
        const pt = particles[i];
        pt.angle += pt.speed;
        pt.drift += 0.015;

        const rBase =
          pt.scatterR + (pt.targetR - pt.scatterR) * easeP + Math.sin(pt.drift) * 4;
        const r = dissolvingRef.current
          ? rBase * (1 + dissolveT * 1.85) - dissolveT * 120 * (pt.warm > 0.5 ? 1 : -0.6)
          : rBase;

        const x = cx + Math.cos(pt.angle) * r;
        const y = cy + Math.sin(pt.angle) * r;

        const a = pt.alpha * (0.25 + easeP * 0.75) * (1 - dissolveT);
        if (a <= 0.01) continue;

        const g = Math.round(180 + pt.warm * 42);
        const b = Math.round(115 + pt.warm * 58);
        ctx.fillStyle = `rgba(232, ${g}, ${b}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (hidden) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden transition-opacity duration-900 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{
        background:
          "radial-gradient(ellipse 75% 70% at 80% 18%, rgba(164,126,72,0.16) 0%, rgba(28,20,13,0.96) 58%, #0c0805 100%)",
        opacity: dissolving ? 0 : 1,
        pointerEvents: dissolving ? "none" : "auto",
      }}
    >
      {/* Live assembling sand ring particles */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Rotating engraved Achaemenid bronze astrolabe medallion */}
      <div
        className="relative flex items-center justify-center mb-10 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          width: "290px",
          height: "290px",
          transform: dissolving ? "scale(1.35)" : `scale(${0.86 + (displayProgress / 100) * 0.14})`,
          opacity: dissolving ? 0 : 0.25 + (displayProgress / 100) * 0.72,
        }}
      >
        {/* Outer rotating disc */}
        <div
          className="absolute inset-0 rounded-full overflow-hidden"
          style={{
            animation: "spin 46s linear infinite",
            maskImage: "radial-gradient(circle, transparent 58%, black 62%, black 97%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(circle, transparent 58%, black 62%, black 97%, transparent 100%)",
          }}
        >
          <img
            src="/assets/gateway/gateway-astrolabe-albedo.webp"
            alt=""
            className="w-full h-full object-cover opacity-90"
            style={{ filter: "sepia(0.18) brightness(0.95) contrast(1.1)" }}
          />
        </div>

        {/* Middle counter-rotating engraved ring */}
        <div
          className="absolute inset-[18%] rounded-full overflow-hidden"
          style={{
            animation: "spin 30s linear infinite reverse",
            maskImage: "radial-gradient(circle, transparent 42%, black 46%, black 94%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(circle, transparent 42%, black 46%, black 94%, transparent 100%)",
          }}
        >
          <img
            src="/assets/gateway/gateway-astrolabe-albedo.webp"
            alt=""
            className="w-full h-full object-cover opacity-85"
            style={{ filter: "sepia(0.22) brightness(1.05)" }}
          />
        </div>

        {/* Subtle golden hairline ring */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 290 290">
          <circle
            cx="145"
            cy="145"
            r="142"
            fill="none"
            stroke="rgba(227,207,169,0.22)"
            strokeWidth="0.75"
          />
          <circle
            cx="145"
            cy="145"
            r="142"
            fill="none"
            stroke="#d8b87d"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 142}
            strokeDashoffset={
              2 * Math.PI * 142 * (1 - displayProgress / 100)
            }
            transform="rotate(-90 145 145)"
            style={{ transition: "stroke-dashoffset 120ms ease-out" }}
          />
        </svg>

        {/* Center subtle core glow */}
        <div
          className="w-16 h-16 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(235,212,165,0.42) 0%, rgba(168,128,72,0.08) 55%, transparent 100%)",
          }}
        />
      </div>

      {/* Brand title & live Persian loading percentage */}
      <div
        className="relative z-10 flex flex-col items-center gap-3 text-center transition-all duration-700"
        style={{
          opacity: dissolving ? 0 : 1,
          transform: dissolving ? "translateY(14px)" : "translateY(0)",
        }}
      >
        <p className="font-display text-3xl tracking-[0.14em] text-[#f1e6d2]">
          تاج و خاکستر
        </p>
        <div className="flex items-center gap-3 text-[13px] text-[#cbb28b]/80">
          <span>در حال بیدار کردن تاریخ</span>
          <span className="h-3 w-[1px] bg-[#cbb28b]/35" />
          <span className="tabular-nums font-medium text-[#e7d5b5] min-w-[36px]">
            ٪{toPersianDigits(displayProgress)}
          </span>
        </div>
      </div>

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
