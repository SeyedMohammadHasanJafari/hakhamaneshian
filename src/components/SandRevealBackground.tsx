"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { museumAudio } from "@/lib/audio";

interface SandRevealBackgroundProps {
  images: { src: string; caption: string }[];
  baseTint: string;
  secondaryTint: string;
  beamColor: string;
  soundMode?: "sand" | "ash";
  active: boolean;
}

const TRAIL_LEN = 10;

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Featherweight GPU single-quad shader at 0.65x internal resolution:
 *   • ~2.4x fewer fragment pixels for instant 60–120 FPS even on laptop iGPUs!
 *   • Early-out when no trail is active (zero per-pixel loop cost at rest!)
 *   • Zero pow() inside the loop, crisp warm museum-brown background + sunbeam
 */
const FRAG = /* glsl */ `
  uniform sampler2D uImg0;
  uniform sampler2D uImg1;
  uniform sampler2D uImg2;
  uniform sampler2D uImg3;
  uniform vec2 uTrail[${TRAIL_LEN}];
  uniform float uTrailAge[${TRAIL_LEN}];
  uniform float uHasTrail;
  uniform float uAspect;
  uniform float uTime;
  uniform vec3 uBaseCol;
  uniform vec3 uEdgeCol;
  uniform vec3 uBeamCol;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  vec3 sampleMosaic(vec2 uv) {
    vec2 localUv = fract(uv * 2.0) * 0.96 + 0.02;
    if (uv.x < 0.5) {
      return uv.y >= 0.5
        ? texture2D(uImg0, localUv).rgb
        : texture2D(uImg2, localUv).rgb;
    }
    return uv.y >= 0.5
      ? texture2D(uImg1, localUv).rgb
      : texture2D(uImg3, localUv).rgb;
  }

  void main() {
    vec2 uv = vUv;

    // 1. Warm museum-brown background + subtle diagonal upper-right sunbeam
    float centerDist = length((uv - vec2(0.52, 0.48)) * vec2(1.15, 1.0));
    vec3 bg = mix(uBaseCol, uEdgeCol, smoothstep(0.0, 0.95, centerDist));

    float ripple = sin(uv.y * 24.0 + sin(uv.x * 6.5) * 1.2);
    float grain = hash(uv * 640.0) - 0.5;
    bg += vec3(0.015, 0.011, 0.005) * ripple + vec3(0.036, 0.027, 0.016) * grain;

    float beam = max(0.0, 1.0 - abs((uv.x * 0.85 + uv.y * 0.55) - 1.08) * 1.15);
    bg += uBeamCol * (beam * beam * (uv.y + uv.x * 0.35)) * 0.28;

    // Early out when cursor hasn't moved recently — almost ZERO GPU cost!
    if (uHasTrail < 0.5) {
      gl_FragColor = vec4(bg, 1.0);
      return;
    }

    vec2 p = vec2(uv.x * uAspect, uv.y);
    float wobble = sin(p.x * 16.0 + uTime * 1.1) * cos(p.y * 14.0 - uTime * 0.9) * 0.018;

    float reveal = 0.0;
    for (int i = 0; i < ${TRAIL_LEN}; i++) {
      float age = uTrailAge[i];
      if (age < 1.0) {
        vec2 tp = vec2(uTrail[i].x * uAspect, uTrail[i].y);
        float d = length(p - tp) - wobble;
        float life = 1.0 - age;
        float rad = 0.08 + 0.09 * life;
        float blob = smoothstep(rad, rad * 0.38, d) * life;
        if (blob > reveal) reveal = blob;
      }
    }

    if (reveal <= 0.01) {
      gl_FragColor = vec4(bg, 1.0);
      return;
    }

    vec3 imgCol = sampleMosaic(uv);
    imgCol *= vec3(1.04, 0.99, 0.9);

    float edge = smoothstep(0.05, 0.35, reveal) * smoothstep(0.92, 0.42, reveal);
    vec3 finalCol = mix(bg, imgCol, smoothstep(0.04, 0.68, reveal));
    finalCol += vec3(0.94, 0.8, 0.52) * edge * 0.16;

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

export default function SandRevealBackground({
  images,
  baseTint,
  secondaryTint,
  beamColor,
  soundMode = "sand",
  active,
}: SandRevealBackgroundProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;
    const host = hostRef.current;
    if (!host) return;

    const getRes = () => ({
      w: Math.max(1, Math.round((host.clientWidth || window.innerWidth) * 0.65)),
      h: Math.max(1, Math.round((host.clientHeight || window.innerHeight) * 0.65)),
    });

    const { w, h } = getRes();
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
      depth: false,
      stencil: false,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const loader = new THREE.TextureLoader();
    const textures = images.slice(0, 4).map((item) => {
      const t = loader.load(item.src);
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      return t;
    });

    const trailPos = Array.from(
      { length: TRAIL_LEN },
      () => new THREE.Vector2(-10, -10)
    );
    const trailAge = new Array<number>(TRAIL_LEN).fill(1.0);
    let head = 0;

    const baseCol = new THREE.Color(baseTint);
    const edgeCol = new THREE.Color(secondaryTint);
    const m = beamColor.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    const beamVec = m
      ? new THREE.Vector3(Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255)
      : new THREE.Vector3(0.95, 0.82, 0.56);

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uImg0: { value: textures[0] },
        uImg1: { value: textures[1] ?? textures[0] },
        uImg2: { value: textures[2] ?? textures[0] },
        uImg3: { value: textures[3] ?? textures[0] },
        uTrail: { value: trailPos },
        uTrailAge: { value: trailAge },
        uHasTrail: { value: 0 },
        uAspect: { value: w / h },
        uTime: { value: 0 },
        uBaseCol: { value: new THREE.Vector3(baseCol.r, baseCol.g, baseCol.b) },
        uEdgeCol: { value: new THREE.Vector3(edgeCol.r, edgeCol.g, edgeCol.b) },
        uBeamCol: { value: beamVec },
      },
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    scene.add(quad);

    let lastX = -1;
    let lastY = -1;
    let lastStamp = 0;

    const onMove = (e: MouseEvent) => {
      const rect = host.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = 1.0 - (e.clientY - rect.top) / Math.max(1, rect.height);
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;

      const now = performance.now();
      const dist = lastX >= 0 ? Math.hypot(nx - lastX, ny - lastY) : 1;
      if (dist > 0.018 || now - lastStamp > 36) {
        trailPos[head].set(nx, ny);
        trailAge[head] = 0.0;
        head = (head + 1) % TRAIL_LEN;
        lastStamp = now;
        if (dist > 0.022) {
          museumAudio.playSandBrush(Math.min(0.42, dist * 4.5), soundMode);
        }
        lastX = nx;
        lastY = ny;
      }
    };

    const onResize = () => {
      const next = getRes();
      renderer.setSize(next.w, next.h, false);
      mat.uniforms.uAspect.value = next.w / next.h;
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("resize", onResize);

    let raf = 0;
    let prev = performance.now();
    let elapsed = 0;
    let renderedIdle = false;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      elapsed += dt;

      const decay = dt * 0.72; // ~1.38s silky fade-back
      let anyAlive = false;
      for (let i = 0; i < TRAIL_LEN; i++) {
        if (trailAge[i] < 1.0) {
          trailAge[i] = Math.min(1.0, trailAge[i] + decay);
          if (trailAge[i] < 1.0) anyAlive = true;
        }
      }

      mat.uniforms.uHasTrail.value = anyAlive ? 1 : 0;
      mat.uniforms.uTime.value = elapsed;

      // Smart idle skip: only re-draw GPU frame when trail is active or first idle frame!
      if (anyAlive || !renderedIdle) {
        renderer.render(scene, camera);
        renderedIdle = !anyAlive;
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", onResize);
      quad.geometry.dispose();
      mat.dispose();
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [active, baseTint, secondaryTint, beamColor, soundMode, images]);

  return (
    <div
      ref={hostRef}
      className="absolute inset-0 overflow-hidden rounded-[22px] pointer-events-none"
      style={{
        background: `radial-gradient(ellipse 72% 68% at 54% 44%, ${baseTint} 0%, ${secondaryTint} 70%, #1d130b 100%)`,
      }}
    />
  );
}
