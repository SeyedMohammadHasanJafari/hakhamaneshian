"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { MONUMENTS } from "@/data/empire";
import { sampleImageToPointCloud, SampledCloud } from "@/lib/pointCloud";
import { museumAudio } from "@/lib/audio";

interface ParticleSceneProps {
  stage: number; // 0 Hero, 1 Pasargadae, 2 Persepolis, 3 Gateway, 4 Monuments
  activeMonument: number; // 0..2
  gatewayProgress: number; // 0..1 step-by-step camera depth through astrolabe!
  orbitYawRef?: React.MutableRefObject<number>;
  orbitVelRef?: React.MutableRefObject<number>;
  onLoadProgress: (p: number) => void;
  onReady: () => void;
}

const PARTICLE_COUNT = 46000;
const DUST_COUNT = 650;

export default function ParticleScene({
  stage,
  activeMonument,
  gatewayProgress,
  orbitYawRef,
  orbitVelRef,
  onLoadProgress,
  onReady,
}: ParticleSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef(stage);
  const monumentRef = useRef(activeMonument);
  const prevMonumentRef = useRef(activeMonument);
  const morphProgressRef = useRef(1);
  const gatewayProgressRef = useRef(gatewayProgress);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    gatewayProgressRef.current = gatewayProgress;
  }, [gatewayProgress]);

  useEffect(() => {
    if (activeMonument !== monumentRef.current) {
      prevMonumentRef.current = monumentRef.current;
      monumentRef.current = activeMonument;
      morphProgressRef.current = 0;
    }
  }, [activeMonument]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    );
    camera.position.set(0, 0, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // Lighting for the 3D Ancient Astrolabe Gateway rings
    const ambLight = new THREE.AmbientLight(0xd8c29a, 0.72);
    scene.add(ambLight);
    const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.35);
    keyLight.position.set(5.5, 4.2, 6.0);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x9a6d38, 1.3);
    rimLight.position.set(-4.0, -2.5, 2.5);
    scene.add(rimLight);
    const centerGlow = new THREE.PointLight(0xeed29c, 2.4, 18);
    centerGlow.position.set(0, 0, -4.5);
    scene.add(centerGlow);

    // -----------------------------------------------------------------------
    // 1. Soft circular ambient atmospheric dust motes (no sharp squares!)
    // -----------------------------------------------------------------------
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSizes = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 14;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 9;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 9 - 1.5;
      dustSizes[i] = 0.8 + Math.random() * 1.9;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("aSize", new THREE.BufferAttribute(dustSizes, 1));
    const dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        uniform float uPixelRatio;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (5.2 / max(2.2, -mvPosition.z)), 1.2, 5.2);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.0, d) * 0.34;
          gl_FragColor = vec4(0.92, 0.81, 0.62, a);
        }
      `,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // -----------------------------------------------------------------------
    // 2. Ancient Gateway (Stage 3): 4 concentric 3D astrolabe rings with bump map
    // -----------------------------------------------------------------------
    const gatewayGroup = new THREE.Group();
    gatewayGroup.visible = false;
    gatewayGroup.scale.setScalar(0.56);
    scene.add(gatewayGroup);

    const texLoader = new THREE.TextureLoader();
    const albedoTex = texLoader.load("/assets/gateway/gateway-astrolabe-albedo.webp");
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    const bumpTex = texLoader.load("/assets/gateway/gateway-astrolabe-bump.webp");

    const ringSpecs = [
      { inner: 2.35, outer: 3.45, z: 0.2, speed: 0.045, emissive: 0.14 },
      { inner: 1.55, outer: 2.3, z: -1.1, speed: -0.075, emissive: 0.22 },
      { inner: 0.92, outer: 1.5, z: -2.5, speed: 0.105, emissive: 0.3 },
      { inner: 0.45, outer: 0.88, z: -3.9, speed: -0.14, emissive: 0.42 },
    ];

    const ringMeshes: THREE.Mesh[] = [];
    ringSpecs.forEach((spec) => {
      const geo = new THREE.RingGeometry(spec.inner, spec.outer, 96, 1);
      // Map UVs cleanly so the circular astrolabe image wraps seamlessly on the ring!
      const posAttr = geo.attributes.position;
      const uvAttr = geo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const u = 0.5 + (vx / 3.45) * 0.49;
        const v = 0.5 + (vy / 3.45) * 0.49;
        uvAttr.setXY(i, u, v);
      }

      const mat = new THREE.MeshStandardMaterial({
        map: albedoTex,
        bumpMap: bumpTex,
        bumpScale: 0.16,
        metalness: 0.62,
        roughness: 0.46,
        color: 0xe3cca1,
        emissive: 0x5c3f1c,
        emissiveIntensity: spec.emissive,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.z = spec.z;
      gatewayGroup.add(mesh);
      ringMeshes.push(mesh);

      // Fine golden inner rim torus
      const torusGeo = new THREE.TorusGeometry(spec.inner, 0.018, 12, 96);
      const torusMat = new THREE.MeshBasicMaterial({
        color: 0xe8c98a,
        transparent: true,
        opacity: 0.48,
      });
      const torus = new THREE.Mesh(torusGeo, torusMat);
      torus.position.z = spec.z + 0.02;
      gatewayGroup.add(torus);
    });

    // Soft luminous golden radial portal core shader
    const coreHaloGeo = new THREE.CircleGeometry(1.15, 64);
    const coreHaloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float glow = exp(-d * d * 3.8);
          vec3 col = mix(vec3(0.68, 0.48, 0.2), vec3(1.0, 0.91, 0.68), smoothstep(0.65, 0.0, d));
          gl_FragColor = vec4(col, glow * 0.72);
        }
      `,
    });
    const coreHalo = new THREE.Mesh(coreHaloGeo, coreHaloMat);
    coreHalo.position.z = -5.1;
    gatewayGroup.add(coreHalo);

    // -----------------------------------------------------------------------
    // 3. Concentric golden pedestal rings beneath the Monument Carousel (Stage 4)
    // -----------------------------------------------------------------------
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -1.16, -0.5);
    pedestalGroup.rotation.x = Math.PI * 0.37;
    pedestalGroup.visible = false;
    scene.add(pedestalGroup);

    [1.15, 1.85, 2.65, 3.55].forEach((r, idx) => {
      const tGeo = new THREE.TorusGeometry(r, 0.012 + (idx === 0 ? 0.008 : 0), 12, 128);
      const tMat = new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0xd9b879 : 0x8f6f3e,
        metalness: 0.78,
        roughness: 0.32,
        emissive: 0x3b2a12,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.75 - idx * 0.14,
      });
      const ring = new THREE.Mesh(tGeo, tMat);
      pedestalGroup.add(ring);
    });

    // -----------------------------------------------------------------------
    // 4. Primary GPU-simulated real-time sand particle cloud
    // -----------------------------------------------------------------------
    const currentPos = new Float32Array(PARTICLE_COUNT * 3);
    const vel = new Float32Array(PARTICLE_COUNT * 3);
    const curColors = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);
    const seeds = new Float32Array(PARTICLE_COUNT * 3);

    // Initialize particles in a soft atmospheric ring before images load
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.4 + Math.random() * 2.2;
      currentPos[i * 3] = Math.cos(a) * r;
      currentPos[i * 3 + 1] = Math.sin(a) * r * 0.7;
      currentPos[i * 3 + 2] = (Math.random() - 0.5) * 2.0;
      curColors[i * 3] = 0.82;
      curColors[i * 3 + 1] = 0.72;
      curColors[i * 3 + 2] = 0.54;
      sizes[i] = 1.5 + Math.random() * 1.4;
      seeds[i * 3] = Math.random();
      seeds[i * 3 + 1] = Math.random();
      seeds[i * 3 + 2] = Math.random();
    }

    const pGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(currentPos, 3);
    const colAttr = new THREE.BufferAttribute(curColors, 3);
    const sizeAttr = new THREE.BufferAttribute(sizes, 1);
    pGeo.setAttribute("position", posAttr);
    pGeo.setAttribute("color", colAttr);
    pGeo.setAttribute("aSize", sizeAttr);

    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      uniforms: {
        uOpacity: { value: 1.0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        varying vec3 vColor;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (7.2 / max(1.4, -mvPosition.z)), 1.0, 12.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        uniform float uOpacity;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          // Crisp matte sand grain with soft feather
          float alpha = smoothstep(0.5, 0.08, d) * uOpacity;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
    });

    const sandPoints = new THREE.Points(pGeo, pMat);
    scene.add(sandPoints);

    // Load all 4 sculpture point clouds asynchronously
    let heroCloud: SampledCloud | null = null;
    const monumentClouds: (SampledCloud | null)[] = [null, null, null];

    (async () => {
      try {
        onLoadProgress(12);
        const hCloud = await sampleImageToPointCloud(
          "/assets/hero/hero-figure-reference.webp",
          {
            targetCount: PARTICLE_COUNT,
            worldHeight: 3.12,
            depthStrength: 0.72,
            threshold: 12,
            yOffset: -0.68,
            edgeDisperse: 0.11,
            colorBoost: 1.1,
          }
        );
        if (disposed) return;
        heroCloud = hCloud;
        onLoadProgress(42);

        for (let i = 0; i < MONUMENTS.length; i++) {
          const mc = await sampleImageToPointCloud(MONUMENTS[i].image, {
            targetCount: PARTICLE_COUNT,
            worldHeight: i === 0 ? 2.15 : i === 1 ? 2.38 : 2.36,
            depthStrength: i === 0 ? 0.85 : 0.72,
            threshold: 12,
            yOffset: 0.56,
            edgeDisperse: 0.08,
            colorBoost: 1.12,
          });
          if (disposed) return;
          monumentClouds[i] = mc;
          onLoadProgress(42 + (i + 1) * 19);
        }

        // Seed initial colors & seeds from hero figure
        curColors.set(hCloud.colors);
        (sizeAttr.array as Float32Array).set(hCloud.sizes);
        seeds.set(hCloud.seeds);
        colAttr.needsUpdate = true;
        sizeAttr.needsUpdate = true;

        onLoadProgress(100);
        onReady();
      } catch (err) {
        console.error("Failed to sample point clouds:", err);
        onLoadProgress(100);
        onReady();
      }
    })();

    // Cursor tracking mapped to world space
    const mouseWorld = new THREE.Vector2(99, 99);
    const mouseVel = new THREE.Vector2(0, 0);
    const lastMouseWorld = new THREE.Vector2(0, 0);
    let hasMouse = false;

    const onMouseMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      const halfH = Math.tan(THREE.MathUtils.degToRad(46 * 0.5)) * camera.position.z;
      const halfW = halfH * camera.aspect;
      const wx = nx * halfW;
      const wy = ny * halfH;

      if (hasMouse) {
        mouseVel.x = wx - lastMouseWorld.x;
        mouseVel.y = wy - lastMouseWorld.y;
        const speed = Math.hypot(mouseVel.x, mouseVel.y);
        if (speed > 0.035 && (stageRef.current === 0 || stageRef.current === 4)) {
          museumAudio.playSandBrush(Math.min(0.95, speed * 2.2));
        }
      }
      hasMouse = true;
      lastMouseWorld.set(wx, wy);
      mouseWorld.set(wx, wy);
    };
    window.addEventListener("mousemove", onMouseMove, { passive: true });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      pMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
      dustMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    };
    window.addEventListener("resize", onResize);

    // Real-time animation & physics loop
    let raf = 0;
    let time = 0;
    let smoothedOpacity = 1;
    let camZ = 5.2;
    let camY = 0;

    const animate = () => {
      if (disposed) return;
      time += 0.016;

      const curStage = stageRef.current;

      // Camera target choreography per stage — auto-adapts distance for 9:16 vertical/mobile viewports!
      const isPortrait = camera.aspect < 0.85;
      const gp = gatewayProgressRef.current;
      const targetCamZ =
        curStage === 3
          ? (isPortrait ? 7.6 : 5.15) - gp * (isPortrait ? 10.6 : 8.4)
          : curStage === 4
          ? isPortrait
            ? 8.2
            : 5.85
          : isPortrait
          ? 7.2
          : 5.2;
      const targetCamY = curStage === 4 ? (isPortrait ? 0.25 : 0.05) : 0;
      camZ += (targetCamZ - camZ) * 0.085;
      camY += (targetCamY - camY) * 0.06;
      camera.position.z = camZ;
      camera.position.y = camY;
      camera.position.x +=
        ((hasMouse && curStage !== 3 ? mouseWorld.x * 0.045 : 0) - camera.position.x) * 0.04;

      // Stage visibility for 3D Gateway rings & Monument pedestal
      gatewayGroup.visible = curStage === 3;
      if (gatewayGroup.visible) {
        const spinBoost = 1.0 + gp * 3.6;
        ringMeshes.forEach((m, i) => {
          m.rotation.z += ringSpecs[i].speed * 0.018 * spinBoost;
        });
        coreHalo.scale.setScalar(
          1.0 + gp * 1.9 + Math.sin(time * 2.1) * 0.08
        );
      }

      pedestalGroup.visible = curStage === 4;
      if (pedestalGroup.visible) {
        pedestalGroup.rotation.z += 0.0012;
      }

      // Skip redundant WebGL render pass on Gallery crystal stages (1 & 2) -> frees 100% GPU for crystals!
      if (curStage === 1 || curStage === 2) {
        if (sandPoints.visible || dustPoints.visible) {
          sandPoints.visible = false;
          dustPoints.visible = false;
          gatewayGroup.visible = false;
          pedestalGroup.visible = false;
          renderer.clear();
        }
        smoothedOpacity = 0.0;
        raf = requestAnimationFrame(animate);
        return;
      }
      dustPoints.visible = true;

      // Gently drift ambient dust motes
      dustPoints.rotation.y = time * 0.015;
      dustPoints.position.y = Math.sin(time * 0.25) * 0.18;

      // Particle visibility: INSTANTLY clear Hero figure when entering Gallery crystals (Stages 1 & 2)!
      const targetOpacity =
        curStage === 0
          ? 0.98
          : curStage === 4
          ? 0.96
          : curStage === 3
          ? 0.34 + gp * 0.25
          : 0.0;
      if (curStage === 1 || curStage === 2) {
        // Snap vanish immediately so the sand Immortal Guard never lingers over Pasargadae/Persepolis!
        smoothedOpacity = 0.0;
      } else {
        smoothedOpacity += (targetOpacity - smoothedOpacity) * 0.1;
      }
      pMat.uniforms.uOpacity.value = smoothedOpacity;
      sandPoints.visible = smoothedOpacity > 0.02;

      // Morph timer advance for Stage 4 monuments
      if (morphProgressRef.current < 1) {
        morphProgressRef.current = Math.min(1, morphProgressRef.current + 0.022);
      }

      // Decay cursor velocity gently
      mouseVel.multiplyScalar(0.86);

      if (sandPoints.visible && heroCloud) {
        const activeCloud =
          curStage === 4
            ? monumentClouds[monumentRef.current] ?? heroCloud
            : heroCloud;

        const targetPositions = activeCloud.positions;
        const targetColors = activeCloud.colors;
        const prevCloud =
          curStage === 4
            ? monumentClouds[prevMonumentRef.current] ?? heroCloud
            : heroCloud;

        const morphT = morphProgressRef.current;
        const morphSwirl = Math.sin(morphT * Math.PI); // 0 -> 1 -> 0 cloud burst
        const isInteractive = curStage === 0 || curStage === 4;
        if (curStage === 4 && orbitYawRef && orbitVelRef) {
          orbitYawRef.current += orbitVelRef.current;
          orbitVelRef.current *= 0.92;
        }
        const dragYaw = curStage === 4 && orbitYawRef ? orbitYawRef.current : 0;
        const rotY = curStage === 4 ? dragYaw + Math.sin(time * 0.28) * 0.14 : 0;
        const cosR = Math.cos(rotY);
        const sinR = Math.sin(rotY);

        const mx = mouseWorld.x;
        const my = mouseWorld.y;
        const mvx = mouseVel.x;
        const mvy = mouseVel.y;
        const interactionRadius = curStage === 0 ? 0.92 : 1.05;
        const rSq = interactionRadius * interactionRadius;

        const posArr = posAttr.array as Float32Array;
        const colArr = colAttr.array as Float32Array;

        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const i3 = i * 3;
          const s0 = seeds[i3];
          const s1 = seeds[i3 + 1];
          const s2 = seeds[i3 + 2];

          // Base target coordinate
          let tx = targetPositions[i3];
          let ty = targetPositions[i3 + 1];
          let tz = targetPositions[i3 + 2];

          if (curStage === 3) {
            // Swirling gateway particle tunnel
            const ang = s0 * Math.PI * 2 + time * (0.28 + s1 * 0.5);
            const rad = 0.55 + s1 * 3.1;
            tx = Math.cos(ang) * rad;
            ty = Math.sin(ang) * rad;
            tz = -((s2 * 8.0 + time * 1.4) % 8.0) + 1.8;
          } else {
            if (curStage === 4 && morphT < 1) {
              // Fluid particle morphing burst across 3D space between monuments
              const ease = morphT * morphT * (3 - 2 * morphT);
              const px0 = prevCloud.positions[i3];
              const py0 = prevCloud.positions[i3 + 1];
              const pz0 = prevCloud.positions[i3 + 2];
              tx = px0 + (tx - px0) * ease + Math.cos(s0 * 18.0 + time) * morphSwirl * 1.25;
              ty = py0 + (ty - py0) * ease + Math.sin(s1 * 18.0 + time) * morphSwirl * 0.95;
              tz = pz0 + (tz - pz0) * ease + Math.sin(s2 * 14.0) * morphSwirl * 1.45;
            }

            // Gentle idle organic breathing & swirling micro-turbulence
            const turb = Math.sin(time * 1.05 + s0 * 12.0 + ty * 1.3) * 0.014;
            const drift = Math.cos(time * 0.8 + s1 * 10.0 + tx * 1.5) * 0.012;
            tx += turb;
            ty += drift;

            // Slow monumental rotation in carousel
            if (rotY !== 0) {
              const rx = tx * cosR - tz * sinR;
              const rz = tx * sinR + tz * cosR;
              tx = rx;
              tz = rz;
            }
          }

          // Spring pull back toward resting shape
          let px = posArr[i3];
          let py = posArr[i3 + 1];
          let pz = posArr[i3 + 2];

          const springK = curStage === 3 ? 0.09 : 0.068;
          vel[i3] += (tx - px) * springK;
          vel[i3 + 1] += (ty - py) * springK;
          vel[i3 + 2] += (tz - pz) * springK;

          let heat = 0;

          // Swirling cursor dispersion physics
          if (isInteractive && hasMouse) {
            const dx = px - mx;
            const dy = py - my;
            const d2 = dx * dx + dy * dy;
            if (d2 < rSq) {
              const dist = Math.sqrt(d2) + 0.0001;
              const falloff = 1.0 - dist / interactionRadius;
              const f = falloff * falloff;
              // Radial scatter + tangential vortex swirl + cursor momentum
              const nx = dx / dist;
              const ny = dy / dist;
              const swirl = (s0 > 0.5 ? 1 : -1) * 0.09;
              vel[i3] += (nx * 0.14 - ny * swirl + mvx * 0.24) * f;
              vel[i3 + 1] += (ny * 0.14 + nx * swirl + mvy * 0.24) * f;
              vel[i3 + 2] += (s2 - 0.5) * 0.16 * f;
              heat = Math.min(1, f * 1.35);
            }
          }

          // Damping / inertia
          vel[i3] *= 0.83;
          vel[i3 + 1] *= 0.83;
          vel[i3 + 2] *= 0.83;

          posArr[i3] = px + vel[i3];
          posArr[i3 + 1] = py + vel[i3 + 1];
          posArr[i3 + 2] = pz + vel[i3 + 2];

          // Temporarily warm displaced sand grains to sunlit cream-gold
          const tr = targetColors[i3];
          const tg = targetColors[i3 + 1];
          const tb = targetColors[i3 + 2];

          const targetR = tr + (0.97 - tr) * heat;
          const targetG = tg + (0.89 - tg) * heat;
          const targetB = tb + (0.72 - tb) * heat;

          colArr[i3] += (targetR - colArr[i3]) * 0.12;
          colArr[i3 + 1] += (targetG - colArr[i3 + 1]) * 0.12;
          colArr[i3 + 2] += (targetB - colArr[i3 + 2]) * 0.12;
        }

        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      dustGeo.dispose();
      dustMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      albedoTex.dispose();
      bumpTex.dispose();
      ringMeshes.forEach((m) => {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      coreHaloGeo.dispose();
      coreHaloMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onLoadProgress, onReady]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-20 pointer-events-none"
      aria-hidden="true"
    />
  );
}
