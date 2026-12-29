"use client";

import React, { useEffect, useRef, useState } from "react";
import { WorldData } from "@/data/empire";
import { museumAudio } from "@/lib/audio";

interface CrystalWorldProps {
  world: WorldData;
  active: boolean;
  zoomPhase: "idle" | "in" | "out";
  onEnter: (world: WorldData) => void;
}

/**
 * Ultra-lightweight 60–120 FPS interactive crystal viewer:
 *   • ZERO per-frame CSS drop-shadow() filter repaints
 *   • ZERO per-frame radial-gradient background string rewrites
 *   • ZERO mix-blend-mode framebuffer readbacks
 *   • Pure GPU-composited translate3d / rotateX / rotateY parallax & floating!
 */
export default function CrystalWorld({
  world,
  active,
  zoomPhase,
  onEnter,
}: CrystalWorldProps) {
  const isPasargadae = world.id === "pasargadae";
  const cutoutSrc = isPasargadae
    ? "/assets/worlds/crystal-pasargadae-cutout.webp"
    : "/assets/worlds/crystal-persepolis-cutout.webp";

  const tiltRef = useRef<HTMLDivElement>(null);
  const sheenOrbRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const mouseTarget = useRef({ x: 0, y: 0 });
  const mouseSmooth = useRef({ x: 0, y: 0 });

  useEffect(() => {
    // Pause JS tilt RAF while zooming in/out so GPU transform animation runs at 100% exclusive smoothness!
    if (!active || zoomPhase !== "idle") return;

    const onGlobalMove = (e: MouseEvent) => {
      mouseTarget.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseTarget.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("mousemove", onGlobalMove, { passive: true });

    let raf = 0;
    let time = 0;
    const tick = () => {
      time += 0.016;
      mouseSmooth.current.x +=
        (mouseTarget.current.x - mouseSmooth.current.x) * 0.1;
      mouseSmooth.current.y +=
        (mouseTarget.current.y - mouseSmooth.current.y) * 0.1;

      const mx = mouseSmooth.current.x;
      const my = mouseSmooth.current.y;
      const floatY = Math.sin(time * 0.95 + (isPasargadae ? 0 : 1.7)) * 10;
      const rx = -my * 12;
      const ry = mx * 15;

      // Pure GPU compositor transform — zero layout, zero repaint!
      if (tiltRef.current) {
        tiltRef.current.style.transform = `perspective(1050px) translate3d(${(mx * 26).toFixed(1)}px, ${(floatY + my * 18).toFixed(1)}px, 0) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
      }
      // Move a static pre-painted radial orb via pure GPU translate3d (zero gradient rebuild!)
      if (sheenOrbRef.current) {
        sheenOrbRef.current.style.transform = `translate3d(${(mx * 95).toFixed(1)}px, ${(my * 72).toFixed(1)}px, 0)`;
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onGlobalMove);
      cancelAnimationFrame(raf);
    };
  }, [active, zoomPhase, isPasargadae]);

  const isZooming = zoomPhase === "in";
  const isReturning = zoomPhase === "out";

  return (
    <div
      className="relative w-full h-full flex items-center justify-center transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
      style={{
        opacity: active ? 1 : 0,
        visibility: active ? "visible" : "hidden",
        transform: active
          ? "perspective(1200px) translate3d(0, 0, 0) rotateY(0deg) scale(1)"
          : "perspective(1200px) translate3d(0, 40px, 0) rotateY(-12deg) scale(0.88)",
        pointerEvents: active ? "auto" : "none",
      }}
    >
      {/* Top-right world callout on desktop, centered above crystal on 9:16 portrait */}
      <div
        className="absolute inset-x-0 top-[11%] items-center md:inset-x-auto md:right-[7.5%] md:top-[21%] md:items-end z-20 flex flex-col pointer-events-none transition-all duration-600"
        style={{
          opacity: isZooming ? 0 : 1,
          transform: isZooming ? "translateX(44px)" : "translateX(0)",
        }}
      >
        <span className="text-[11px] tracking-[0.08em] text-[#e7d5b5]/85 mb-1">
          {world.indexLabel}
        </span>
        <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold text-[#f4ead8] tracking-wide">
          {world.title}
        </h2>
        <svg
          width="240"
          height="64"
          viewBox="0 0 240 64"
          className="mt-1 -ml-[140px] overflow-visible hidden md:block"
        >
          <polyline
            points="238,2 115,2 6,58"
            fill="none"
            stroke="rgba(239,221,186,0.68)"
            strokeWidth="1"
            className={active ? "leader-line-draw" : ""}
          />
          <circle cx="6" cy="58" r="3.2" fill="#f1e1c1" />
        </svg>
      </div>

      {/* Bottom-left enter world callout on desktop, centered below crystal on 9:16 portrait */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          museumAudio.playCrystalChime(1.12);
          onEnter(world);
        }}
        onMouseEnter={() => museumAudio.playCrystalChime(0.95)}
        className="group absolute inset-x-0 bottom-[11.5%] items-center md:inset-x-auto md:left-[7.5%] md:bottom-[23%] md:items-start z-20 flex flex-col cursor-pointer transition-all duration-600"
        style={{
          opacity: isZooming ? 0 : 1,
          transform: isZooming ? "translateX(-44px)" : "translateX(0)",
        }}
      >
        <svg
          width="265"
          height="54"
          viewBox="0 0 265 54"
          className="mb-1 -mr-[165px] overflow-visible pointer-events-none hidden md:block"
        >
          <polyline
            points="2,50 128,50 259,4"
            fill="none"
            stroke="rgba(239,221,186,0.64)"
            strokeWidth="1"
            className={active ? "leader-line-draw" : ""}
          />
          <circle cx="259" cy="4" r="3.2" fill="#d8b87d" />
        </svg>
        <span className="font-display text-2xl text-[#f4ead8] flex items-center gap-2 border-b border-transparent group-hover:border-[#d8b87d]/75 pb-0.5 transition-all">
          <span>{world.ctaLabel}</span>
          <span className="text-[#d8b87d] text-lg transition-transform group-hover:-translate-x-1 group-hover:-translate-y-0.5">
            ↖
          </span>
        </span>
      </button>

      {/* Bottom-right subtitle caption */}
      <div
        className="absolute inset-x-0 bottom-[5%] text-center md:inset-x-auto md:right-[5%] md:bottom-[6.5%] md:text-right z-20 pointer-events-none transition-opacity duration-400"
        style={{ opacity: isZooming ? 0 : 1 }}
      >
        <p className="font-display text-base md:text-xl text-[#f1e1c1]/85">
          {world.subtitle}
        </p>
      </div>

      {/* Subtle swipe hint bottom-left */}
      <div
        className="absolute left-[5%] bottom-[6.5%] z-20 pointer-events-none hidden md:flex items-center gap-2 text-[11px] text-[#e7d5b5]/72 transition-opacity duration-400"
        style={{ opacity: isZooming ? 0 : 1 }}
      >
        <span className="w-2 h-2 rounded-full bg-[#d8b87d]/80" />
        <span>موس را روی پس‌زمینه بکشید تا شن‌ها کنار بروند</span>
      </div>

      {/* Static pre-painted soft warm halo behind crystal (ZERO filter repaint!) */}
      <div
        className="absolute w-[680px] h-[560px] rounded-full pointer-events-none transition-transform duration-700"
        style={{
          transform: isZooming ? "scale(2.4)" : hovered ? "scale(1.08)" : "scale(1)",
          opacity: isZooming ? 0.5 : hovered ? 0.52 : 0.36,
          background:
            "radial-gradient(ellipse at center, rgba(242,214,158,0.42) 0%, rgba(196,154,88,0.14) 40%, transparent 72%)",
        }}
      />

      {/* Interactive Crystal Specimen — 100% GPU compositor only! */}
      <div
        data-cursor="ورود"
        className="relative z-10 flex flex-col items-center cursor-pointer will-change-transform transition-[transform,opacity] ease-[cubic-bezier(0.22,1,0.36,1)]"
        onMouseEnter={() => {
          setHovered(true);
          museumAudio.playCrystalChime(isPasargadae ? 1.0 : 0.88);
        }}
        onMouseLeave={() => {
          setHovered(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          museumAudio.playCrystalChime(1.18);
          onEnter(world);
        }}
        style={{
          transitionDuration: isZooming ? "880ms" : isReturning ? "920ms" : "380ms",
          transform: isZooming
            ? "scale(3.4)"
            : hovered
            ? "scale(1.06)"
            : "scale(1)",
          opacity: isZooming ? 0.08 : 1,
        }}
      >
        {/* 3D parallax wrapper (zero drop-shadow filter!) */}
        <div
          ref={tiltRef}
          className="relative will-change-transform flex items-center justify-center overflow-visible"
        >
          {/* Grounded shadow oval rendered as cheap CSS gradient instead of drop-shadow filter */}
          <div
            className="absolute inset-8 rounded-full pointer-events-none -z-10"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(8,5,2,0.58) 0%, transparent 72%)",
              transform: "translateY(28px)",
            }}
          />

          <img
            src={cutoutSrc}
            alt={world.title}
            draggable={false}
            className={
              isPasargadae
                ? "w-[clamp(250px,68vw,560px)] md:w-[clamp(300px,36vw,560px)] h-auto select-none"
                : "w-[clamp(300px,84vw,760px)] md:w-[clamp(380px,49vw,780px)] h-auto select-none"
            }
            style={{
              opacity: hovered ? 1 : 0.98,
            }}
          />

          {/* Pure GPU-translated specular highlight orb (NO mix-blend-mode, NO gradient rebuild!) */}
          <div
            className="absolute inset-0 pointer-events-none overflow-hidden rounded-full"
            style={{ opacity: hovered ? 0.52 : 0.22, transition: "opacity 300ms ease" }}
          >
            <div
              ref={sheenOrbRef}
              className="absolute left-1/2 top-1/2 -ml-[160px] -mt-[160px] w-[320px] h-[320px] rounded-full will-change-transform"
              style={{
                background:
                  "radial-gradient(circle, rgba(255,246,220,0.55) 0%, rgba(232,196,132,0.16) 40%, transparent 72%)",
              }}
            />
          </div>
        </div>

        {/* Crisp translucent caustic ripple rings beneath crystal (NO mix-blend-mode!) */}
        <div className="relative -mt-2 w-[360px] h-[54px] pointer-events-none flex items-center justify-center">
          <div
            className="absolute inset-0 rounded-full opacity-75"
            style={{
              background: `radial-gradient(ellipse at center, rgba(248,224,168,0.34) 0%, ${world.ambientGlow} 42%, transparent 72%)`,
            }}
          />
          <svg viewBox="0 0 360 54" className="relative w-full h-full opacity-55">
            <ellipse
              cx="180"
              cy="27"
              rx="156"
              ry="19"
              fill="none"
              stroke="rgba(244,218,162,0.36)"
              strokeWidth="1.2"
              strokeDasharray="68 42 110 38"
              style={{
                transformOrigin: "180px 27px",
                animation: "causticSpin 18s linear infinite",
              }}
            />
            <ellipse
              cx="180"
              cy="27"
              rx="112"
              ry="13"
              fill="none"
              stroke="rgba(255,238,196,0.48)"
              strokeWidth="1.4"
              strokeDasharray="48 28 74 26"
              style={{
                transformOrigin: "180px 27px",
                animation: "causticSpin 12s linear infinite reverse",
              }}
            />
          </svg>
        </div>
      </div>

      <style jsx global>{`
        @keyframes causticSpin {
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
