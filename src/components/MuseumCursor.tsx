"use client";

import React, { useEffect, useRef } from "react";

/**
 * Razor-sharp zero-re-render magnetic museum cursor.
 * Never CSS-scales text (keeps Persian glyphs rendered natively at 1:1 12px resolution
 * by smoothly expanding the outer pill/circle width & height instead of transform scale!).
 */
export default function MuseumCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(pointer: coarse)").matches) return;

    const ring = ringRef.current;
    const dot = dotRef.current;
    const labelEl = labelRef.current;
    if (!ring || !dot || !labelEl) return;

    let tx = -100;
    let ty = -100;
    let rx = -100;
    let ry = -100;
    let visible = false;
    let curLabel = "";
    let isInteractive = false;

    const applyVisualState = () => {
      if (curLabel) {
        ring.style.width = "84px";
        ring.style.height = "38px";
        ring.style.borderRadius = "9999px";
        ring.style.borderColor = "rgba(232, 201, 134, 0.92)";
        ring.style.backgroundColor = "rgba(22, 15, 9, 0.88)";
        ring.style.boxShadow = "0 8px 24px rgba(0, 0, 0, 0.5)";
        labelEl.style.opacity = "1";
      } else if (isInteractive) {
        ring.style.width = "48px";
        ring.style.height = "48px";
        ring.style.borderRadius = "9999px";
        ring.style.borderColor = "rgba(232, 201, 134, 0.85)";
        ring.style.backgroundColor = "rgba(22, 15, 9, 0.25)";
        ring.style.boxShadow = "none";
        labelEl.style.opacity = "0";
      } else {
        ring.style.width = "32px";
        ring.style.height = "32px";
        ring.style.borderRadius = "9999px";
        ring.style.borderColor = "rgba(227, 207, 169, 0.48)";
        ring.style.backgroundColor = "rgba(0, 0, 0, 0)";
        ring.style.boxShadow = "none";
        labelEl.style.opacity = "0";
      }
    };

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!visible) {
        visible = true;
        rx = tx;
        ry = ty;
        ring.style.opacity = "1";
        dot.style.opacity = "1";
      }

      const target = e.target as HTMLElement | null;
      const tagged = target?.closest?.("[data-cursor]") as HTMLElement | null;
      const btn = target?.closest?.("button, a") as HTMLElement | null;

      const nextLabel = tagged?.getAttribute("data-cursor") ?? "";
      const nextInteractive = Boolean(tagged || btn);

      if (nextLabel !== curLabel || nextInteractive !== isInteractive) {
        curLabel = nextLabel;
        isInteractive = nextInteractive;
        labelEl.textContent = nextLabel;
        applyVisualState();
      }
    };

    const onLeave = () => {
      visible = false;
      ring.style.opacity = "0";
      dot.style.opacity = "0";
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    let raf = 0;
    const tick = () => {
      rx += (tx - rx) * 0.18;
      ry += (ty - ry) * 0.18;

      // Pure 1:1 translation (integer-rounded to avoid subpixel text blur!)
      ring.style.transform = `translate3d(${Math.round(rx)}px, ${Math.round(ry)}px, 0) translate(-50%, -50%)`;
      dot.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0) translate(-50%, -50%)`;
      dot.style.opacity = visible ? (curLabel ? "0" : "1") : "0";

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[80] w-8 h-8 rounded-full border pointer-events-none items-center justify-center opacity-0 hidden md:flex"
        style={{
          transition:
            "width 200ms cubic-bezier(0.22,1,0.36,1), height 200ms cubic-bezier(0.22,1,0.36,1), border-color 180ms ease, background-color 180ms ease, opacity 180ms ease",
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
        }}
      >
        <span
          ref={labelRef}
          className="font-sans text-[12px] font-medium leading-none text-[#f7eedd] whitespace-nowrap opacity-0 transition-opacity duration-150"
          style={{
            WebkitFontSmoothing: "antialiased",
            textRendering: "geometricPrecision",
          }}
        />
      </div>
      <div
        ref={dotRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[80] w-1.5 h-1.5 rounded-full bg-[#e8c98a] pointer-events-none opacity-0 hidden md:block"
      />
    </>
  );
}
