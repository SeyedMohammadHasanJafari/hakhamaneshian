"use client";

import React, { useEffect } from "react";
import { RotateCcw, X } from "lucide-react";

interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
  onRestart: () => void;
}

const TIMELINE = [
  { year: "۵۵۹ پ.م", title: "آغاز فرمانروایی کورش بزرگ و پایه‌گذاری هخامنشیان" },
  { year: "۵۵۰ پ.م", title: "بنیان‌گذاری پاسارگاد و نخستین باغ پردیس ایرانی" },
  { year: "۵۳۸ پ.م", title: "صدور منشور کورش به خط میخی اکدی در بابل" },
  { year: "۵۱۸ پ.م", title: "آغاز ساخت صفه‌ی سنگی تخت جمشید به فرمان داریوش بزرگ" },
  { year: "۴۸۶ پ.م", title: "تکمیل دروازه‌ی ملل با نگهبانان بالدار در عصر خشایارشا" },
  { year: "۳۳۰ پ.م", title: "آتش‌سوزی پارسه و پایان دو سده شکوه سیاسی هخامنشیان" },
];

export default function CreditsModal({
  open,
  onClose,
  onRestart,
}: CreditsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-[#0d0906]/85 backdrop-blur-md"
      onClick={onClose}
      dir="rtl"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] rounded-[24px] border border-[#cbb28b]/25 bg-[#18110a] p-8 md:p-11 shadow-[0_40px_120px_rgba(0,0,0,0.9)]"
      >
        <div className="flex items-start justify-between mb-8">
          <div>
            <p className="text-sm text-[#d8b87d]/65 tracking-[0.25em] mb-1" dir="ltr">
              𐎠𐎼𐎡𐎹  •  𐎱𐎠𐎼𐎿
            </p>
            <h2 className="font-display text-4xl font-bold text-[#f4ead8]">
              شناسنامه و گاه‌شمار تاج و خاکستر
            </h2>
          </div>
          <button
            type="button"
            aria-label="بستن شناسنامه"
            onClick={onClose}
            className="p-2 text-[#cbb28b]/75 hover:text-[#f4ead8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <ol className="space-y-3.5 border-r border-[#d8b87d]/28 pr-6 mb-9">
          {TIMELINE.map((item) => (
            <li key={item.year} className="relative flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-5">
              <span className="absolute -right-[29px] top-2 w-2 h-2 rounded-full bg-[#d8b87d]" />
              <span className="text-xs font-medium text-[#e8c98a] min-w-[68px] tabular-nums">
                {item.year}
              </span>
              <span className="text-sm text-[#e7d5b5]/85 leading-relaxed">
                {item.title}
              </span>
            </li>
          ))}
        </ol>

        <div className="pt-6 border-t border-[#cbb28b]/18 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs text-[#cbb28b]/60 leading-relaxed max-w-md">
            موزه‌ی دیجیتال سه‌بعدی هخامنشیان — پیاده‌سازی با{" "}
            <span dir="ltr" className="inline-block">Next.js</span>،{" "}
            <span dir="ltr" className="inline-block">Three.js</span>، شیدرهای{" "}
            <span dir="ltr" className="inline-block">WebGL</span>، تصاویر بهینه‌شده‌ی{" "}
            <span dir="ltr" className="inline-block">WebP</span> و صدای رویه‌ای.
          </p>

          <button
            type="button"
            onClick={() => {
              onClose();
              onRestart();
            }}
            className="flex items-center gap-2 px-5 py-2 rounded-full border border-[#d8b87d]/45 bg-[#251a10] text-[#f4ead8] text-xs hover:border-[#e8c98a] hover:bg-[#312316] transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازگشت به آغاز سفر</span>
          </button>
        </div>
      </div>
    </div>
  );
}
