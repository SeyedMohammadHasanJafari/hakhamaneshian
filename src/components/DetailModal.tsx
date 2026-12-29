"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { WorldData } from "@/data/empire";
import EmpireMapStrip from "./EmpireMapStrip";

interface DetailModalProps {
  world: WorldData | null;
  closing: boolean;
  onClose: () => void;
}

export default function DetailModal({
  world,
  closing,
  onClose,
}: DetailModalProps) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (!world) {
      setEntered(false);
      return;
    }
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setEntered(true));
    });
    return () => cancelAnimationFrame(id);
  }, [world]);

  useEffect(() => {
    if (!world) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [world, onClose]);

  if (!world) return null;

  const isShown = entered && !closing;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 bg-[#130c07]/94 transition-opacity ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{
        transitionDuration: closing ? "720ms" : "680ms",
        opacity: isShown ? 1 : 0,
      }}
      dir="rtl"
    >
      <div
        className="relative w-full h-full max-w-[1440px] max-h-[92vh] rounded-[24px] overflow-hidden border border-[#cbb28b]/25 bg-[#1c140c] shadow-[0_32px_80px_rgba(0,0,0,0.85)] flex flex-col will-change-transform transition-[transform,opacity] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transitionDuration: closing ? "740ms" : "700ms",
          transform: isShown ? "scale(1)" : closing ? "scale(0.68)" : "scale(0.82)",
          opacity: isShown ? 1 : 0,
        }}
      >
        {/* Top bar */}
        <header className="relative z-20 flex items-center justify-between px-8 py-5 border-b border-[#cbb28b]/15 bg-[#120d08]/85 backdrop-blur-sm">
          <div className="flex items-center gap-4 text-[12px] tracking-wide text-[#cbb28b]/80">
            <span className="font-display text-lg text-[#f1e6d2]">تاج و خاکستر</span>
            <span className="h-3.5 w-[1px] bg-[#cbb28b]/30" />
            <span>{world.indexLabel}</span>
            <span className="hidden md:inline text-[#cbb28b]/55" dir="ltr">
              {world.coords}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="group flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#cbb28b]/30 bg-[#1e160f]/80 text-[#f1e6d2] text-sm hover:border-[#e7d5b5]/70 hover:bg-[#2a1f15] transition-all cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            <span>بازگشت به گالری</span>
          </button>
        </header>

        {/* Scrollable editorial body */}
        <div className="detail-scroll relative flex-1 overflow-y-auto px-8 md:px-14 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Narrative column */}
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs tracking-[0.06em] text-[#d8b87d]/90">
                {world.era}
              </p>
              <div>
                <h2 className="font-display text-5xl md:text-6xl font-bold text-[#f4ead8] leading-[1.12]">
                  {world.title}
                </h2>
                <p className="font-display text-2xl text-[#cbb28b] mt-2">
                  {world.subtitle}
                </p>
              </div>

              <blockquote className="border-r-2 border-[#d8b87d]/60 pr-5 py-1 text-[17px] leading-[1.85] text-[#e9d7b7]/95 font-display">
                {world.quote}
              </blockquote>

              <div className="space-y-4 text-[15px] leading-[1.95] text-[#e7d5b5]/80">
                {world.paragraphs.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </div>

            {/* Hero vista + archival gallery */}
            <div className="lg:col-span-6 space-y-6">
              <div className="relative rounded-2xl overflow-hidden border border-[#cbb28b]/25 shadow-[0_24px_65px_rgba(0,0,0,0.7)] aspect-[16/9]">
                <img
                  src={world.detailVista}
                  alt={world.title}
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, transparent 55%, rgba(12,8,5,0.72) 100%)",
                  }}
                />
                <span className="absolute bottom-3.5 right-4 text-xs text-[#e7d5b5]/85">
                  بازسازی معماری تاریخی — {world.title}
                </span>
              </div>

              {/* 4 archival plates */}
              <div className="grid grid-cols-2 gap-3.5">
                {world.revealImages.map((img, i) => (
                  <figure
                    key={i}
                    className="group relative rounded-xl overflow-hidden border border-[#cbb28b]/18 aspect-[16/10] bg-[#1a130d]"
                  >
                    <img
                      src={img.src}
                      alt={img.caption}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      style={{ filter: "brightness(0.88) saturate(0.9)" }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0c0805]/85 via-transparent to-transparent" />
                    <figcaption className="absolute bottom-2 right-2.5 left-2.5 text-[11px] leading-snug text-[#f1e6d2]/85">
                      {img.caption}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </div>

          {/* Architectural stats strip */}
          <div className="mt-12 pt-8 border-t border-[#cbb28b]/18 grid grid-cols-1 md:grid-cols-3 gap-8">
            {world.stats.map((st, idx) => (
              <div key={idx} className="space-y-1.5">
                <p className="text-[11px] tracking-[0.06em] text-[#cbb28b]/65">
                  {st.label}
                </p>
                <p className="font-display text-4xl font-bold text-[#f4ead8]">
                  {st.value}
                </p>
                <p className="text-xs text-[#e7d5b5]/65">{st.detail}</p>
              </div>
            ))}
          </div>

          {/* Minimal engraved Achaemenid Royal Road map */}
          <EmpireMapStrip activeId={world.id} />
        </div>
      </div>
    </div>
  );
}
