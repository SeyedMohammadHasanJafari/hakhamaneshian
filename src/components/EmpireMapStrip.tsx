"use client";

import React from "react";

interface EmpireMapStripProps {
  activeId: "pasargadae" | "persepolis";
}

const CITIES = [
  { id: "babylon", label: "بابل", sub: "۵۳۹ پ.م" },
  { id: "susa", label: "شوش", sub: "پایتخت اداری" },
  { id: "pasargadae", label: "پاسارگاد", sub: "۵۵۰ پ.م" },
  { id: "persepolis", label: "تخت جمشید", sub: "۵۱۸ پ.م" },
  { id: "naqsh", label: "نقش رستم", sub: "آرامگاه شاهان" },
];

/**
 * Minimal engraved golden cartographic route strip across the Achaemenid Empire.
 */
export default function EmpireMapStrip({ activeId }: EmpireMapStripProps) {
  return (
    <div className="mt-10 rounded-2xl border border-[#cbb28b]/18 bg-[#16100a]/75 px-6 py-5">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[11px] tracking-[0.06em] text-[#d8b87d]/85">
          راه شاهی و کانون‌های شاهنشاهی هخامنشی
        </p>
        <span className="text-xs text-[#cbb28b]/45 select-none" dir="ltr">
          𐎱𐎠𐎼𐎿
        </span>
      </div>

      <div className="relative flex items-center justify-between overflow-x-auto pb-1 gap-2">
        {/* Engraved golden route line */}
        <div className="absolute left-6 right-6 top-[7px] h-[1px] bg-gradient-to-l from-[#d8b87d]/20 via-[#d8b87d]/55 to-[#d8b87d]/20" />

        {CITIES.map((city) => {
          const isCurrent = city.id === activeId;
          return (
            <div
              key={city.id}
              className="relative z-10 flex flex-col items-center text-center gap-1.5 min-w-[72px]"
            >
              <span
                className={`block rounded-full transition-all ${
                  isCurrent
                    ? "w-3.5 h-3.5 bg-[#e8c98a] ring-4 ring-[#d8b87d]/25 shadow-[0_0_16px_rgba(232,201,138,0.85)]"
                    : "w-2.5 h-2.5 bg-[#7e6038] border border-[#cbb28b]/50 mt-0.5"
                }`}
              />
              <span
                className={`font-display text-sm md:text-base ${
                  isCurrent ? "text-[#f4ead8] font-bold" : "text-[#cbb28b]/75"
                }`}
              >
                {city.label}
              </span>
              <span className="text-[10px] text-[#cbb28b]/50">{city.sub}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
