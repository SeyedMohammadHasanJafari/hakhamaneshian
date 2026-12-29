"use client";

import React, { useEffect, useRef } from "react";
import { HERO_PAINTINGS, HeroPainting } from "@/data/empire";

interface OriginPoint {
  x: number;
  y: number;
}

interface HeroPaintingsProps {
  visible: boolean;
  transitioning: boolean;
  entered: boolean;
  onSelectPainting: (painting: HeroPainting, origin: OriginPoint) => void;
}

export default function HeroPaintings({
  visible,
  transitioning,
  entered,
  onSelectPainting,
}: HeroPaintingsProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const frameRefs = useRef<(HTMLDivElement | null)[]>([]);
  const centerRef = useRef<HTMLDivElement>(null);
  const mouseTarget = useRef({ x: 0, y: 0 });
  const frameCurrent = useRef(
    HERO_PAINTINGS.map(() => ({ x: 0, y: 0, rx: 0, ry: 0 }))
  );
  const centerCurrent = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouseTarget.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseTarget.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    let raf = 0;
    const tick = () => {
      const mx = mouseTarget.current.x;
      const my = mouseTarget.current.y;

      // Center painting noticeable smooth counter-parallax
      centerCurrent.current.x += (-mx * 22 - centerCurrent.current.x) * 0.09;
      centerCurrent.current.y += (-my * 14 - centerCurrent.current.y) * 0.09;
      if (centerRef.current) {
        centerRef.current.style.transform = `translate3d(${centerCurrent.current.x}px, ${centerCurrent.current.y}px, 0)`;
      }

      // 4 surrounding paintings react vividly & independently with 3D tilt and unique lag
      HERO_PAINTINGS.forEach((p, idx) => {
        const el = frameRefs.current[idx];
        if (!el) return;
        const stiffness = 0.075 + idx * 0.018;
        const tx = mx * p.parallaxDepth * (idx % 2 === 0 ? -1 : 0.92);
        const ty = my * (p.parallaxDepth * 0.65) * (idx < 2 ? -0.9 : 0.85);
        const rx = -my * 8.5;
        const ry = mx * 10.5;

        const cur = frameCurrent.current[idx];
        cur.x += (tx - cur.x) * stiffness;
        cur.y += (ty - cur.y) * stiffness;
        cur.rx += (rx - cur.rx) * stiffness;
        cur.ry += (ry - cur.ry) * stiffness;

        el.style.transform = `perspective(950px) translate3d(${cur.x.toFixed(2)}px, ${cur.y.toFixed(2)}px, 0) rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg)`;
      });

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={layerRef}
      className="fixed inset-0 z-10 overflow-hidden pointer-events-none transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{
        opacity: visible ? (transitioning ? 0 : 1) : 0,
        transform: transitioning ? "scale(1.18)" : "scale(1)",
        pointerEvents: "none",
      }}
    >
      {/* Museum gallery wall background */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-[1.03] transition-transform duration-1000"
        style={{
          backgroundImage: "url('/assets/hero/museum-wall.webp')",
          filter: "brightness(0.86) saturate(0.92)",
        }}
      />

      {/* Ambient warm wall haze */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 62% at 50% 42%, rgba(216,184,125,0.08) 0%, rgba(16,11,8,0.42) 72%, rgba(10,7,5,0.88) 100%)",
        }}
      />

      {/* Large center master painting behind the 3D sand Immortal Guard */}
      <div
        ref={centerRef}
        className="absolute left-1/2 top-[47%] md:top-[44%] -translate-x-1/2 -translate-y-1/2 w-[88vw] md:w-[56vw] md:max-w-[920px] aspect-[16/9] transition-opacity duration-1000 will-change-transform"
        style={{
          opacity: entered ? 1 : 0,
          transitionDelay: "180ms",
        }}
      >
        <div
          className="relative w-full h-full shadow-[0_36px_95px_rgba(0,0,0,0.82)]"
          style={{
            border: "10px solid #6b512e",
            outline: "1px solid rgba(231, 213, 181, 0.28)",
            boxShadow:
              "0 40px 100px rgba(0,0,0,0.82), inset 0 0 0 3px #3a2a16, inset 0 0 0 6px #8f7042",
          }}
        >
          <img
            src="/assets/hero/painting-center.webp"
            alt="تخت جمشید — تالار آپادانا و دروازه‌ی ملل"
            className="w-full h-full object-cover"
            style={{ filter: "brightness(0.82) contrast(1.04) saturate(0.88)" }}
            draggable={false}
          />
          {/* Soft center vignette so title typography & sand figure pop */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(16,11,7,0.42) 0%, rgba(16,11,7,0.16) 44%, rgba(14,10,7,0.52) 100%), radial-gradient(ellipse 65% 65% at 50% 50%, rgba(235,205,150,0.06) 0%, rgba(12,8,5,0.42) 100%)",
            }}
          />
        </div>
      </div>

      {/* 4 Surrounding antique golden framed paintings */}
      {HERO_PAINTINGS.map((p, idx) => {
        const isLeft = idx < 2;
        return (
          <div
            key={p.id}
            ref={(el) => {
              frameRefs.current[idx] = el;
            }}
            className={`absolute ${p.positionClass} transition-opacity duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform`}
            style={{
              opacity: entered ? 1 : 0,
              marginLeft: transitioning && isLeft ? "-14vw" : "0",
              marginRight: transitioning && !isLeft ? "-14vw" : "0",
              transitionDelay: `${p.delay}s`,
              pointerEvents: visible && entered && !transitioning ? "auto" : "none",
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                onSelectPainting(p, {
                  x: rect.left + rect.width * 0.5,
                  y: rect.top + rect.height * 0.5,
                });
              }}
              aria-label={`مشاهده توضیحات ${p.title}`}
              data-cursor="مشاهده"
              className={`group relative block w-full aspect-[4/3] ${p.floatClass} shadow-[0_28px_72px_rgba(0,0,0,0.85)] cursor-pointer text-right focus:outline-none`}
            >
              {/* Antique gold carved frame image */}
              <img
                src="/assets/hero/antique-frame-border.webp"
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover select-none rounded-[2px] transition-transform duration-500 group-hover:scale-[1.03]"
                style={{
                  filter: "brightness(0.88) contrast(1.06) saturate(0.86)",
                }}
                draggable={false}
              />
              {/* Painting fitted precisely inside the carved inner rectangle */}
              <div
                className="absolute overflow-hidden transition-transform duration-500 group-hover:scale-[1.03]"
                style={{
                  top: "21.6%",
                  bottom: "21.4%",
                  left: "16.7%",
                  right: "16.7%",
                  boxShadow: "inset 0 0 18px rgba(0,0,0,0.85)",
                }}
              >
                <img
                  src={p.src}
                  alt={p.label}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
                  style={{
                    filter: "brightness(0.86) contrast(1.04) saturate(0.86)",
                  }}
                  draggable={false}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse 80% 80% at 62% 28%, transparent 35%, rgba(12,8,5,0.46) 100%)",
                  }}
                />
                {/* Subtle golden museum caption hint on hover */}
                <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-[#0d0906]/90 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <span className="text-[11px] font-display text-[#f4ead8] drop-shadow">
                    {p.label} ↖
                  </span>
                </div>
              </div>
              {/* Soft outer shadow vignette blending frame into museum wall */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  boxShadow: "inset 0 0 24px rgba(10,7,4,0.45)",
                }}
              />
            </button>
          </div>
        );
      })}

      {/* Peripheral depth blur & soft warm upper-right light shaft */}
      <div className="absolute inset-0 peripheral-blur-mask" />
      <div className="absolute inset-0 museum-atmosphere" />
      <div className="absolute inset-0 museum-grain" />
    </div>
  );
}
