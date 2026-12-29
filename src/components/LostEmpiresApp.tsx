"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Info, Menu, Volume2, VolumeX, X } from "lucide-react";
import { HeroPainting, MONUMENTS, STAGES, WORLDS, WorldData } from "@/data/empire";
import { museumAudio } from "@/lib/audio";
import CinematicLoader from "./CinematicLoader";
import HeroPaintings from "./HeroPaintings";
import ParticleScene from "./ParticleScene";
import SandRevealBackground from "./SandRevealBackground";
import CrystalWorld from "./CrystalWorld";
import DetailModal from "./DetailModal";
import PaintingDetailModal from "./PaintingDetailModal";
import MuseumCursor from "./MuseumCursor";
import CreditsModal from "./CreditsModal";

const TO_FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export default function LostEmpiresApp() {
  const [stage, setStage] = useState(0);
  const [activeMonument, setActiveMonument] = useState(1); // Start on iconic Persepolis / Gate of All Nations or Cyrus Cylinder? 0 = Cyrus Cylinder!
  const [loadProgress, setLoadProgress] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [showMonumentFact, setShowMonumentFact] = useState(false);
  const [selectedWorld, setSelectedWorld] = useState<WorldData | null>(null);
  const [selectedPainting, setSelectedPainting] = useState<HeroPainting | null>(null);
  const [paintingOrigin, setPaintingOrigin] = useState<{ x: number; y: number } | null>(null);
  const [heroCameraZoomed, setHeroCameraZoomed] = useState(false);
  const paintingTimerRef = useRef<number | null>(null);
  const orbitYawRef = useRef(0);
  const orbitVelRef = useRef(0);
  const dragStateRef = useRef<{ active: boolean; lastX: number }>({
    active: false,
    lastX: 0,
  });
  const [zoomPhase, setZoomPhase] = useState<"idle" | "in" | "out">("idle");
  const [closingModal, setClosingModal] = useState(false);
  const [gatewayStep, setGatewayStep] = useState(0); // 0..6 deliberate scroll steps through astrolabe!
  const [tunnelFlash, setTunnelFlash] = useState(false);
  const [heroLeaving, setHeroLeaving] = useState(false);

  const GATEWAY_MAX_STEPS = 6;
  const lockRef = useRef(false);
  const stageRef = useRef(0);
  const gatewayStepRef = useRef(0);
  const modalRef = useRef<WorldData | null>(null);

  useEffect(() => {
    setActiveMonument(0);
    // Preload all tiny WebP detail vistas & gallery plates so DetailModal opens with 0ms decode stall!
    WORLDS.forEach((w) => {
      const v = new Image();
      v.src = w.detailVista;
      w.revealImages.forEach((r) => {
        const im = new Image();
        im.src = r.src;
      });
    });
  }, []);

  useEffect(() => {
    stageRef.current = stage;
    museumAudio.setDroneMood(stage);
  }, [stage]);

  useEffect(() => {
    gatewayStepRef.current = gatewayStep;
  }, [gatewayStep]);

  useEffect(() => {
    modalRef.current = selectedWorld;
  }, [selectedWorld]);

  const goToStage = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(STAGES.length - 1, next));
    if (clamped === stageRef.current || lockRef.current) return;

    lockRef.current = true;
    museumAudio.playTransition();

    // Hero -> Gallery transition
    if (stageRef.current === 0 && clamped > 0) {
      setHeroLeaving(true);
      setTimeout(() => {
        setStage(clamped);
        setHeroLeaving(false);
      }, 220);
      setTimeout(() => {
        lockRef.current = false;
      }, 880);
      return;
    }

    if (clamped === 3) {
      setGatewayStep(stageRef.current === 4 ? GATEWAY_MAX_STEPS - 1 : 0);
    }

    setStage(clamped);
    setTimeout(() => {
      lockRef.current = false;
    }, 850);
  }, []);

  // Deliberate step-by-step scroll through Astrolabe Gateway (6 crisp scrolls!)
  const stepGateway = useCallback((dir: 1 | -1) => {
    if (lockRef.current) return;
    lockRef.current = true;
    const cur = gatewayStepRef.current;
    const next = cur + dir;
    museumAudio.playAstrolabeTick(Math.max(0, Math.min(GATEWAY_MAX_STEPS, next)), GATEWAY_MAX_STEPS);

    if (next < 0) {
      setGatewayStep(0);
      setStage(2);
      setTimeout(() => {
        lockRef.current = false;
      }, 720);
      return;
    }

    if (next >= GATEWAY_MAX_STEPS) {
      setGatewayStep(GATEWAY_MAX_STEPS);
      setTunnelFlash(true);
      museumAudio.playTransition();
      setTimeout(() => {
        setStage(4);
        setActiveMonument(0); // Always arrive cleanly at Cyrus Cylinder!
        setGatewayStep(0);
      }, 540);
      setTimeout(() => {
        setTunnelFlash(false);
        lockRef.current = false;
      }, 980);
      return;
    }

    setGatewayStep(next);
    setTimeout(() => {
      lockRef.current = false;
    }, 260);
  }, []);

  const paintingModalRef = useRef<HeroPainting | null>(null);

  useEffect(() => {
    paintingModalRef.current = selectedPainting;
  }, [selectedPainting]);

  // Silky unhurried Zoom-In into crystal — pauses background WebGL immediately for locked 60+ FPS!
  const handleEnterWorld = useCallback(
    (world: WorldData) => {
      if (zoomPhase !== "idle" || selectedWorld) return;
      setZoomPhase("in");
      setClosingModal(false);
      window.setTimeout(() => {
        setSelectedWorld(world);
      }, 460);
    },
    [zoomPhase, selectedWorld]
  );

  // Silky unhurried Zoom-Out back into the gallery crystal
  const handleCloseModal = useCallback(() => {
    if (closingModal) return;
    setClosingModal(true);
    setZoomPhase("out");
    window.setTimeout(() => {
      setSelectedWorld(null);
      setClosingModal(false);
    }, 760);
    window.setTimeout(() => {
      setZoomPhase("idle");
    }, 1020);
  }, [closingModal]);

  // Two-beat Hero Painting Travel: FIRST zoom dead-center onto the exact painting -> THEN open banner!
  const handleSelectHeroPainting = useCallback(
    (painting: HeroPainting, origin: { x: number; y: number }) => {
      if (heroCameraZoomed || selectedPainting) return;
      museumAudio.playCrystalChime(1.02);
      setPaintingOrigin(origin);
      setHeroCameraZoomed(true);
      if (paintingTimerRef.current) window.clearTimeout(paintingTimerRef.current);
      paintingTimerRef.current = window.setTimeout(() => {
        setSelectedPainting(painting);
      }, 620);
    },
    [heroCameraZoomed, selectedPainting]
  );

  // Controlled single-gesture scroll & step-by-step Astrolabe choreography
  useEffect(() => {
    if (!loaderDone) return;

    const onWheel = (e: WheelEvent) => {
      if (modalRef.current || paintingModalRef.current || menuOpen) return;
      if (Math.abs(e.deltaY) < 26) return;
      e.preventDefault();
      if (stageRef.current === 3) {
        stepGateway(e.deltaY > 0 ? 1 : -1);
      } else if (e.deltaY > 0) {
        goToStage(stageRef.current + 1);
      } else {
        goToStage(stageRef.current - 1);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalRef.current || paintingModalRef.current) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        if (stageRef.current === 3) stepGateway(1);
        else goToStage(stageRef.current + 1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        if (stageRef.current === 3) stepGateway(-1);
        else goToStage(stageRef.current - 1);
      } else if (stageRef.current === 4 && e.key === "ArrowLeft") {
        museumAudio.playMorphChime();
        setActiveMonument((p) => (p + 1) % MONUMENTS.length);
      } else if (stageRef.current === 4 && e.key === "ArrowRight") {
        museumAudio.playMorphChime();
        setActiveMonument((p) => (p - 1 + MONUMENTS.length) % MONUMENTS.length);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    // Touch swipe navigation for 9:16 portrait / mobile / Reels capture!
    let touchStartY = 0;
    let touchStartX = 0;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (modalRef.current || paintingModalRef.current || menuOpen) return;
      if (e.changedTouches.length !== 1) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      const dx = touchStartX - e.changedTouches[0].clientX;
      if (Math.abs(dy) > 48 && Math.abs(dy) > Math.abs(dx)) {
        if (stageRef.current === 3) {
          stepGateway(dy > 0 ? 1 : -1);
        } else {
          goToStage(stageRef.current + (dy > 0 ? 1 : -1));
        }
      }
    };
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [loaderDone, menuOpen, goToStage, stepGateway]);

  const handleLoadProgress = useCallback((p: number) => {
    setLoadProgress(p);
  }, []);

  const handleReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleLoaderComplete = useCallback(() => {
    setLoaderDone(true);
  }, []);

  const handleToggleAudio = () => {
    const enabled = museumAudio.toggle();
    setAudioOn(enabled);
  };

  const changeMonument = (idx: number, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (stageRef.current !== 4) return;
    const target = (idx + MONUMENTS.length) % MONUMENTS.length;
    if (target === activeMonument) return;
    museumAudio.playMorphChime();
    setShowMonumentFact(false);
    setActiveMonument(target);
  };

  const currentMonument = MONUMENTS[activeMonument];
  const isGalleryFramed = stage >= 1;
  const heroZoomStyle: React.CSSProperties = {
    transformOrigin: paintingOrigin
      ? `${paintingOrigin.x}px ${paintingOrigin.y}px`
      : "50% 50%",
    transform:
      stage === 0 && heroCameraZoomed ? "scale(2.85)" : "scale(1)",
    transition: "transform 680ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease",
    willChange: heroCameraZoomed ? "transform" : "auto",
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0c0805] text-[#f1e6d2]">
      {/* 1. Custom Magnetic Museum Cursor */}
      <MuseumCursor />

      {/* 1b. Custom Astrolabe Sand Loading Sequence */}
      <CinematicLoader
        progress={loadProgress}
        ready={sceneReady}
        onComplete={handleLoaderComplete}
      />

      {/* 2. Hero 3D Camera Dolly Wrapper (moves the ENTIRE museum wall, 4 paintings, title & sand figure!) */}
      <div
        className="fixed inset-0 z-10 pointer-events-none"
        style={heroZoomStyle}
      >
        <HeroPaintings
          visible={stage === 0}
          transitioning={heroLeaving}
          entered={loaderDone}
          onSelectPainting={handleSelectHeroPainting}
        />
      </div>

      {/* 3. Rounded 95vw x 95vh Museum Container for Stages 1..4 (never transform-scales WebGL clip box!) */}
      <div
        className="fixed inset-0 z-10 flex items-center justify-center transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          opacity: isGalleryFramed ? 1 : 0,
          pointerEvents: isGalleryFramed ? "auto" : "none",
          padding: isGalleryFramed ? "2.4vh 2.4vw" : "0",
        }}
      >
        <div
          className="relative w-full h-full overflow-hidden border border-[#cbb28b]/20 shadow-[0_32px_100px_rgba(0,0,0,0.88)] transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            borderRadius: isGalleryFramed ? "22px" : "0px",
            background:
              stage === 1
                ? "radial-gradient(ellipse 74% 68% at 54% 44%, #5c4328 0%, #3b2a18 62%, #22170e 100%)"
                : stage === 2
                ? "radial-gradient(ellipse 74% 68% at 54% 44%, #52452d 0%, #342919 62%, #1f170f 100%)"
                : stage === 3
                ? "radial-gradient(ellipse 70% 66% at 50% 48%, #4d381e 0%, #2a1d10 68%, #160e08 100%)"
                : "radial-gradient(ellipse 72% 62% at 62% 24%, #4f3a20 0%, #24190e 65%, #120c07 100%)",
          }}
        >
          {/* Stage 1 Background: Pasargadae Sand-Reveal (warm museum brown + diagonal sunbeam!) */}
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: stage === 1 ? 1 : 0,
              pointerEvents: stage === 1 ? "auto" : "none",
            }}
          >
            <SandRevealBackground
              images={WORLDS[0].revealImages}
              baseTint="#543b21"
              secondaryTint="#2b1c10"
              beamColor="rgba(244, 210, 146, 0.28)"
              soundMode="sand"
              active={stage === 1 && !selectedWorld && zoomPhase === "idle"}
            />
          </div>

          {/* Stage 2 Background: Persepolis Ash/Sand-Reveal (warm antique olive-bronze + sunbeam!) */}
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: stage === 2 ? 1 : 0,
              pointerEvents: stage === 2 ? "auto" : "none",
            }}
          >
            <SandRevealBackground
              images={WORLDS[1].revealImages}
              baseTint="#4b4229"
              secondaryTint="#262113"
              beamColor="rgba(232, 212, 152, 0.28)"
              soundMode="ash"
              active={stage === 2 && !selectedWorld && zoomPhase === "idle"}
            />
          </div>

          {/* Subtle ambient sunbeam overlay from upper-right (skip mix-blend grain on WebGL crystal stages!) */}
          <div className="absolute inset-0 museum-atmosphere pointer-events-none" />
          {stage >= 3 && (
            <div className="absolute inset-0 museum-grain pointer-events-none" />
          )}

          {/* Stage 1 Content: World 01 — Pasargadae Crystal */}
          <div
            className="absolute inset-0 z-20"
            style={{
              pointerEvents: stage === 1 ? "auto" : "none",
              visibility: stage === 1 ? "visible" : "hidden",
            }}
          >
            <CrystalWorld
              world={WORLDS[0]}
              active={stage === 1}
              zoomPhase={stage === 1 ? zoomPhase : "idle"}
              onEnter={handleEnterWorld}
            />
          </div>

          {/* Stage 2 Content: World 02 — Persepolis Crystal */}
          <div
            className="absolute inset-0 z-20"
            style={{
              pointerEvents: stage === 2 ? "auto" : "none",
              visibility: stage === 2 ? "visible" : "hidden",
            }}
          >
            <CrystalWorld
              world={WORLDS[1]}
              active={stage === 2}
              zoomPhase={stage === 2 ? zoomPhase : "idle"}
              onEnter={handleEnterWorld}
            />
          </div>
        </div>
      </div>

      {/* 4. Persistent Real-Time GPU WebGL Scene (moves in sync with Hero 3D Camera Dolly!) */}
      <div
        className="fixed inset-0 z-20 pointer-events-none"
        style={{
          ...heroZoomStyle,
          opacity: stage === 0 && heroCameraZoomed ? 0.18 : 1,
        }}
      >
        <ParticleScene
          stage={stage}
          activeMonument={activeMonument}
          gatewayProgress={gatewayStep / GATEWAY_MAX_STEPS}
          orbitYawRef={orbitYawRef}
          orbitVelRef={orbitVelRef}
          onLoadProgress={handleLoadProgress}
          onReady={handleReady}
        />
      </div>

      {/* Luminous golden exit flash during Gateway fly-through */}
      <div
        className="fixed inset-0 z-30 pointer-events-none transition-opacity duration-500"
        style={{
          opacity: tunnelFlash ? 0.62 : 0,
          background:
            "radial-gradient(circle at 50% 50%, #f5dfaf 0%, rgba(196,154,88,0.45) 45%, transparent 80%)",
        }}
      />

      {/* 4b. Stage 3 & 4 UI Overlays (above WebGL canvas for crisp legibility) */}
      <div
        className="fixed inset-0 z-30 flex flex-col items-center justify-end pb-[8vh] pointer-events-none transition-all duration-700"
        style={{
          opacity: stage === 3 ? 1 : 0,
          transform: stage === 3 ? "translateY(0)" : "translateY(18px)",
        }}
      >
        <p className="font-display text-2xl md:text-3xl text-[#f4ead8] drop-shadow-[0_4px_20px_rgba(0,0,0,0.92)] mb-2">
          گذر از دروازه‌ی اسطرلاب
        </p>
        <p className="text-sm text-[#e7d5b5]/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] scroll-hint-pulse mb-3">
          قدم‌به‌قدم اسکرول کنید تا به منشور کورش برسید ({TO_FA_DIGITS[Math.min(gatewayStep, GATEWAY_MAX_STEPS)]} / ۶)
        </p>
        <div className="w-48 h-[2px] rounded-full bg-[#e7d5b5]/20 overflow-hidden">
          <div
            className="h-full bg-[#d8b87d] transition-all duration-300 ease-out"
            style={{ width: `${Math.min(100, (gatewayStep / GATEWAY_MAX_STEPS) * 100)}%` }}
          />
        </div>
      </div>

      <div
        className="fixed inset-0 z-40 flex flex-col justify-between px-4 py-8 md:p-14 transition-all duration-700"
        style={{
          opacity: stage === 4 ? 1 : 0,
          visibility: stage === 4 ? "visible" : "hidden",
          pointerEvents: stage === 4 ? "auto" : "none",
        }}
      >
        {/* Transparent 360-degree Drag-to-Orbit zone over the floating sand monument */}
        <div
          data-cursor="بچرخانید"
          className="fixed inset-x-[18%] top-[12%] bottom-[32%] cursor-grab active:cursor-grabbing z-10"
          onPointerDown={(e) => {
            dragStateRef.current = { active: true, lastX: e.clientX };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragStateRef.current.active) return;
            const dx = e.clientX - dragStateRef.current.lastX;
            dragStateRef.current.lastX = e.clientX;
            orbitYawRef.current += dx * 0.0085;
            orbitVelRef.current = dx * 0.0028;
          }}
          onPointerUp={() => {
            dragStateRef.current.active = false;
          }}
        />

        <div />

        {/* Left / Right navigation arrows */}
        <div className="flex items-center justify-between px-4 md:px-10 pointer-events-none">
          <button
            type="button"
            aria-label="اثر بعدی"
            onClick={(e) => changeMonument(activeMonument + 1, e)}
            className="pointer-events-auto w-12 h-12 rounded-full border border-[#cbb28b]/28 bg-[#120d08]/55 backdrop-blur-sm flex items-center justify-center text-[#e7d5b5] hover:border-[#e7d5b5]/75 hover:bg-[#241a10]/80 transition-all cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="اثر قبلی"
            onClick={(e) => changeMonument(activeMonument - 1, e)}
            className="pointer-events-auto w-12 h-12 rounded-full border border-[#cbb28b]/28 bg-[#120d08]/55 backdrop-blur-sm flex items-center justify-center text-[#e7d5b5] hover:border-[#e7d5b5]/75 hover:bg-[#241a10]/80 transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Subtle dark scrim under bottom typography so monument labels always stay crisp */}
        <div
          className="fixed bottom-0 left-0 right-0 h-[34vh] pointer-events-none -z-10"
          style={{
            background:
              "linear-gradient(180deg, transparent 0%, rgba(16,11,7,0.62) 48%, rgba(14,9,6,0.88) 100%)",
          }}
        />

        {/* Bottom monument label & selectors */}
        <div className="relative flex flex-col items-center text-center gap-1.5 pb-1">
          <p className="text-[11px] tracking-wide text-[#d8b87d]/85">
            {currentMonument.era}
          </p>
          <h3 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold text-[#f4ead8] drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)]">
            {currentMonument.title}
          </h3>
          <p className="text-[11px] sm:text-xs md:text-sm text-[#e7d5b5]/75 max-w-lg mb-1 md:mb-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] px-2">
            {currentMonument.description}
          </p>

          {/* Selector pills + historical hotspot fact button */}
          <div className="flex flex-wrap items-center justify-center gap-3 md:gap-5 text-xs pt-2 relative z-50">
            {MONUMENTS.map((m, idx) => {
              const isActive = idx === activeMonument;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={(e) => changeMonument(idx, e)}
                  className={`px-2 md:px-2.5 py-1.5 transition-all cursor-pointer border-b ${
                    isActive
                      ? "text-[#f4ead8] border-[#d8b87d]"
                      : "text-[#cbb28b]/65 border-transparent hover:text-[#e7d5b5]/95"
                  }`}
                >
                  {isActive ? `[ ${m.shortName} ]` : m.shortName}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowMonumentFact((p) => !p)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#cbb28b]/30 text-[#e8c98a] hover:border-[#e8c98a] hover:bg-[#2a1f14]/65 transition-all cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              <span>نکته‌ی تاریخی</span>
            </button>
          </div>

          {/* Smoothly animated expandable historical fact card right BELOW tabs */}
          <div
            className="grid w-full max-w-xl transition-all duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] relative z-50"
            style={{
              gridTemplateRows: showMonumentFact && stage === 4 ? "1fr" : "0fr",
              opacity: showMonumentFact && stage === 4 ? 1 : 0,
              marginTop: showMonumentFact && stage === 4 ? "10px" : "0px",
              pointerEvents: showMonumentFact && stage === 4 ? "auto" : "none",
            }}
          >
            <div className="overflow-hidden">
              <div
                className="rounded-2xl border border-[#d8b87d]/28 bg-[#18110a]/95 px-5 py-3.5 shadow-2xl text-right transition-transform duration-450 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform:
                    showMonumentFact && stage === 4
                      ? "translateY(0)"
                      : "translateY(-8px)",
                }}
              >
                <div className="flex items-center justify-between gap-3 mb-1">
                  <p className="font-display text-base text-[#e8c98a]">
                    {currentMonument.factTitle}
                  </p>
                  <button
                    type="button"
                    aria-label="بستن نکته"
                    onClick={() => setShowMonumentFact(false)}
                    className="text-[#cbb28b]/65 hover:text-[#f4ead8] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs leading-[1.85] text-[#e7d5b5]/85">
                  {currentMonument.factBody}
                </p>
              </div>
            </div>
          </div>

          {/* Slide index bottom-right */}
          <span className="hidden md:block absolute bottom-0 right-2 text-xs text-[#cbb28b]/75 tabular-nums">
            {currentMonument.indexLabel}
          </span>
        </div>
      </div>

      {/* 5. Hero Typography Overlay (Stage 0 — also pulls into/out of clicked corner!) */}
      <section
        className="fixed inset-0 z-30 flex flex-col items-center justify-between pt-20 pb-7 px-5 md:px-10 pointer-events-none"
        style={{
          ...heroZoomStyle,
          opacity:
            stage === 0 && loaderDone && !heroLeaving && !heroCameraZoomed ? 1 : 0,
          transform: heroLeaving
            ? "scale(1.06) translateY(-14px)"
            : stage === 0 && heroCameraZoomed
            ? "scale(1.8)"
            : "scale(1) translateY(0)",
        }}
      >
        {/* Top headline centered above the sand Immortal Guard */}
        <div className="text-center mt-[1vh] md:mt-[2vh]">
          <p className="font-display text-[clamp(1.2rem,3.6vw,1.9rem)] text-[#e9d8ba]/92 drop-shadow-[0_2px_18px_rgba(0,0,0,0.85)]">
            پژواک فراتر از قاب
          </p>
          <h1 className="font-display text-[clamp(2.8rem,9vw,5.4rem)] font-bold leading-[1.06] text-[#f5ebd9] tracking-[0.02em] drop-shadow-[0_10px_38px_rgba(0,0,0,0.85)] mt-1">
            تاج و خاکستر
          </h1>
        </div>

        {/* Bottom row: stacks cleanly on 9:16 portrait, spreads on 16:9 desktop */}
        <div className="w-full max-w-[1440px] flex flex-col-reverse gap-3 items-center md:flex-row md:items-end md:justify-between text-center md:text-right">
          {/* Bottom-right poetic motto */}
          <p className="font-display text-sm md:text-xl leading-relaxed text-[#e7d5b5]/80 max-w-[260px] md:max-w-[230px] drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
            سفر در میان شهرهای فراموش‌شده‌ی هخامنشیان
          </p>

          {/* Bottom-center magnetic enter CTA */}
          <button
            type="button"
            onClick={() => goToStage(1)}
            onMouseEnter={() => museumAudio.playCrystalChime(0.95)}
            className="pointer-events-auto group px-7 py-2.5 rounded-full border border-[#e7d5b5]/35 bg-[#1a130d]/45 backdrop-blur-sm text-[#f4ead8] font-display text-lg md:text-xl hover:border-[#d8b87d]/80 hover:bg-[#2a1f14]/75 hover:scale-[1.04] transition-all cursor-pointer shadow-[0_12px_36px_rgba(0,0,0,0.65)]"
          >
            ورود به گالری
          </button>

          {/* Bottom-left scroll hint */}
          <button
            type="button"
            onClick={() => goToStage(1)}
            className="pointer-events-auto hidden md:flex items-center gap-2 text-xs text-[#cbb28b]/75 hover:text-[#f4ead8] transition-colors cursor-pointer scroll-hint-pulse"
          >
            <span>برای ورود اسکرول کنید</span>
            <span>↓</span>
          </button>
        </div>
      </section>

      {/* 6. Minimal Fixed Global Header (RTL) */}
      <header
        className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-8 md:px-11 py-6 transition-opacity duration-700"
        style={{ opacity: loaderDone ? 1 : 0 }}
      >
        {/* Brand mark + subtle Old Persian cuneiform + live Era Counter (Right side in RTL) */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => goToStage(0)}
            className="flex items-center gap-3 text-[#f1e6d2]/90 hover:text-[#d8b87d] transition-colors cursor-pointer"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#d8b87d]" />
            <span className="font-display text-xl tracking-[0.06em]">تاج و خاکستر</span>
          </button>
          <span className="hidden sm:inline h-3.5 w-[1px] bg-[#cbb28b]/25" />
          <span className="hidden sm:inline text-xs text-[#d8b87d]/85 tabular-nums">
            {STAGES[stage]?.year}
          </span>
          <span
            className="hidden md:inline text-[11px] text-[#cbb28b]/38 select-none tracking-[0.2em]"
            dir="ltr"
          >
            𐎱𐎠𐎼𐎿
          </span>
        </div>

        {/* Utility controls (Left side in RTL) */}
        <div className="flex items-center gap-5 text-xs">
          <button
            type="button"
            onClick={handleToggleAudio}
            className="flex items-center gap-1.5 text-[#cbb28b]/85 hover:text-[#f4ead8] transition-colors cursor-pointer"
          >
            {audioOn ? (
              <Volume2 className="w-3.5 h-3.5 text-[#d8b87d]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 opacity-65" />
            )}
            <span>{audioOn ? "صدا روشن" : "صدا"}</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="flex items-center gap-1.5 text-[#e7d5b5]/90 hover:text-[#d8b87d] transition-colors cursor-pointer"
          >
            <span>منو</span>
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Subtle right-edge stage progress indicator dots */}
      {loaderDone && (
        <nav
          aria-label="مسیر موزه"
          className="fixed left-6 top-1/2 -translate-y-1/2 z-40 hidden md:flex flex-col items-center gap-3"
        >
          {STAGES.map((s) => {
            const active = s.id === stage;
            return (
              <button
                key={s.id}
                type="button"
                title={s.label}
                onClick={() => goToStage(s.id)}
                className={`rounded-full transition-all duration-300 cursor-pointer ${
                  active
                    ? "w-2 h-6 bg-[#d8b87d] shadow-[0_0_12px_rgba(216,184,125,0.65)]"
                    : "w-1.5 h-1.5 bg-[#cbb28b]/35 hover:bg-[#cbb28b]/80"
                }`}
              />
            );
          })}
        </nav>
      )}

      {/* 7. Smoothly Animated Slide-in Archive Navigation Drawer (RTL right edge!) */}
      <div
        className="fixed inset-0 z-50 flex justify-start transition-opacity duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          backgroundColor: menuOpen ? "rgba(8, 5, 3, 0.72)" : "rgba(8, 5, 3, 0)",
          opacity: menuOpen ? 1 : 0,
          pointerEvents: menuOpen ? "auto" : "none",
        }}
        onClick={() => setMenuOpen(false)}
      >
        <aside
          className="w-full max-w-[340px] sm:max-w-sm h-full bg-[#130e09]/96 border-l border-[#cbb28b]/20 p-8 sm:p-10 flex flex-col justify-between shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          style={{
            transform: menuOpen ? "translateX(0%)" : "translateX(102%)",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <div className="flex items-center justify-between mb-10 sm:mb-12">
              <span className="font-display text-2xl text-[#f4ead8]">
                تالارهای موزه
              </span>
              <button
                type="button"
                aria-label="بستن منو"
                onClick={() => setMenuOpen(false)}
                className="p-1.5 text-[#cbb28b]/80 hover:text-[#f4ead8] transition-transform hover:rotate-90 duration-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ul className="space-y-4 sm:space-y-5">
              {STAGES.map((s, idx) => {
                const isCurrent = s.id === stage;
                return (
                  <li
                    key={s.id}
                    style={{
                      transition: `transform 480ms cubic-bezier(0.22,1,0.36,1) ${menuOpen ? 90 + idx * 55 : 0}ms, opacity 360ms ease ${menuOpen ? 90 + idx * 55 : 0}ms`,
                      transform: menuOpen ? "translateX(0)" : "translateX(26px)",
                      opacity: menuOpen ? 1 : 0,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        goToStage(s.id);
                      }}
                      className={`w-full text-right flex items-center justify-between py-2 border-b transition-all cursor-pointer ${
                        isCurrent
                          ? "border-[#d8b87d]/70 text-[#f4ead8]"
                          : "border-[#cbb28b]/12 text-[#cbb28b]/70 hover:text-[#f4ead8] hover:border-[#cbb28b]/40"
                      }`}
                    >
                      <span className="font-display text-2xl">{s.label}</span>
                      <span className="text-xs tabular-nums opacity-70">
                        ۰{TO_FA_DIGITS[s.id + 1]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div
            className="space-y-4 border-t border-[#cbb28b]/15 pt-5 transition-opacity duration-400"
            style={{ opacity: menuOpen ? 1 : 0 }}
          >
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setCreditsOpen(true);
              }}
              className="w-full py-2 rounded-full border border-[#d8b87d]/35 bg-[#20160d] text-xs text-[#e8c98a] hover:border-[#e8c98a] transition-all cursor-pointer"
            >
              شناسنامه و گاه‌شمار هخامنشیان
            </button>
            <p className="text-xs leading-relaxed text-[#cbb28b]/60">
              موزه‌ی تعاملی سه‌بعدی هخامنشیان — ساخته‌شده با فناوری‌های{" "}
              <span dir="ltr" className="inline-block">Next.js</span>،{" "}
              <span dir="ltr" className="inline-block">Three.js</span>، شیدرهای{" "}
              <span dir="ltr" className="inline-block">WebGL</span> و صدای رویه‌ای.
            </p>
          </div>
        </aside>
      </div>

      {/* 8. Historical Detail View Modal (Smooth Zoom-In / Zoom-Out from Crystal) */}
      <DetailModal
        world={selectedWorld}
        closing={closingModal}
        onClose={handleCloseModal}
      />

      {/* 9. Two-Beat Hero Painting Banner (opens cleanly AFTER camera arrives at clicked frame!) */}
      <PaintingDetailModal
        painting={selectedPainting}
        onCloseStart={() => setHeroCameraZoomed(false)}
        onClose={() => {
          setSelectedPainting(null);
        }}
      />

      {/* 10. Museum Credits & Historical Timeline */}
      <CreditsModal
        open={creditsOpen}
        onClose={() => setCreditsOpen(false)}
        onRestart={() => goToStage(0)}
      />
    </main>
  );
}
