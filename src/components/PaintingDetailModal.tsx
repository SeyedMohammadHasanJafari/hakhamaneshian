"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { HeroPainting } from "@/data/empire";

interface PaintingDetailModalProps {
  painting: HeroPainting | null;
  onCloseStart?: () => void;
  onClose: () => void;
}

/**
 * Unfolds gracefully right after the Hero 3D camera finishes travelling
 * straight into the clicked corner painting; closes smoothly before the
 * camera pulls back out to the original centered museum view.
 */
export default function PaintingDetailModal({
  painting,
  onCloseStart,
  onClose,
}: PaintingDetailModalProps) {
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!painting) return;
    setClosing(false);
    setVisible(false);
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setVisible(true));
    });
    return () => cancelAnimationFrame(id);
  }, [painting]);

  useEffect(() => {
    if (!painting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") triggerClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [painting]);

  const triggerClose = () => {
    if (closing) return;
    setClosing(true);
    setVisible(false);
    // After brief fade, tell parent to dolly camera smoothly BACK OUT
    window.setTimeout(() => {
      if (onCloseStart) onCloseStart();
    }, 200);
    window.setTimeout(() => {
      onClose();
      setClosing(false);
    }, 340);
  };

  if (!painting) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 md:p-10 transition-all duration-400 ease-out"
      style={{
        backgroundColor: visible
          ? "rgba(16, 11, 7, 0.72)"
          : "rgba(16, 11, 7, 0)",
        backdropFilter: visible ? "blur(8px)" : "blur(0px)",
      }}
      onClick={triggerClose}
      dir="rtl"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[1160px] rounded-[24px] overflow-hidden border border-[#cbb28b]/28 bg-[#1a120b]/96 shadow-[0_40px_110px_rgba(0,0,0,0.88)] will-change-transform"
        style={{
          transition:
            "transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease",
          transform: visible ? "scale(1) translateY(0)" : "scale(0.92) translateY(14px)",
          opacity: visible ? 1 : 0,
        }}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-7 py-4 border-b border-[#cbb28b]/16 bg-[#150f09]/85">
          <div className="flex items-center gap-3 text-xs text-[#cbb28b]/80">
            <span className="font-display text-lg text-[#f4ead8]">
              تاج و خاکستر
            </span>
            <span className="h-3.5 w-[1px] bg-[#cbb28b]/30" />
            <span>{painting.location}</span>
          </div>

          <button
            type="button"
            onClick={triggerClose}
            className="group flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#cbb28b]/32 bg-[#231910]/85 text-[#f4ead8] text-sm hover:border-[#e7d5b5]/75 hover:bg-[#2f2216] transition-all cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            <span>بازگشت به موزه</span>
          </button>
        </div>

        {/* Content grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-7 md:p-10 items-center">
          {/* Framed high-res painting */}
          <div className="lg:col-span-6">
            <div className="relative rounded-xl overflow-hidden border-[6px] border-[#6e522e] shadow-[0_24px_60px_rgba(0,0,0,0.75)] aspect-[4/3]">
              <img
                src={painting.src}
                alt={painting.title}
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  boxShadow: "inset 0 0 28px rgba(10,6,3,0.45)",
                }}
              />
            </div>
          </div>

          {/* Editorial Persian text */}
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs tracking-wide text-[#d8b87d]">
              {painting.era}
            </p>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-[#f4ead8] leading-[1.16]">
              {painting.title}
            </h2>
            <blockquote className="border-r-2 border-[#d8b87d]/65 pr-4 py-0.5 font-display text-lg leading-[1.8] text-[#ebd9b8]">
              {painting.quote}
            </blockquote>
            <div className="space-y-3 text-sm md:text-[15px] leading-[1.9] text-[#e7d5b5]/82">
              {painting.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {painting.highlights.map((item, idx) => (
                <span
                  key={idx}
                  className="text-xs px-3 py-1.5 rounded-full border border-[#cbb28b]/25 bg-[#261b11]/70 text-[#e7d5b5]/90"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
