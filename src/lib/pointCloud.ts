"use client";

export interface SampledCloud {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  seeds: Float32Array;
  count: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Samples an isolated sculpture image on a pitch-black background into a dense,
 * volumetric 3D matte sand point cloud with exact aspect preservation.
 */
export async function sampleImageToPointCloud(
  src: string,
  options: {
    targetCount: number;
    worldHeight: number;
    depthStrength?: number;
    threshold?: number;
    yOffset?: number;
    edgeDisperse?: number;
    colorBoost?: number;
    xShift?: number;
  }
): Promise<SampledCloud> {
  const {
    targetCount,
    worldHeight,
    depthStrength = 0.72,
    threshold = 18,
    yOffset = 0,
    edgeDisperse = 0.08,
    colorBoost = 1.04,
    xShift = 0,
  } = options;

  const img = await loadImage(src);

  // Sample on a clean bounded offscreen canvas for fast deterministic extraction
  const maxDim = 320;
  const aspect = img.width / img.height;
  const w = aspect >= 1 ? maxDim : Math.round(maxDim * aspect);
  const h = aspect >= 1 ? Math.round(maxDim / aspect) : maxDim;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Could not create 2D context for point cloud sampling");
  }

  ctx.drawImage(img, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;

  interface Candidate {
    u: number;
    v: number;
    r: number;
    g: number;
    b: number;
    lum: number;
    weight: number;
  }

  const candidates: Candidate[] = [];
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      const lum = r * 0.299 + g * 0.587 + b * 0.114;

      if (lum > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        // Slightly bias brighter sunlit sculpted planes for richer relief
        const normLum = (lum - threshold) / (255 - threshold);
        candidates.push({
          u: x,
          v: y,
          r,
          g,
          b,
          lum: normLum,
          weight: 0.35 + normLum * 0.65,
        });
      }
    }
  }

  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const seeds = new Float32Array(targetCount * 3);

  if (candidates.length === 0) {
    return { positions, colors, sizes, seeds, count: targetCount };
  }

  const bboxW = Math.max(1, maxX - minX);
  const bboxH = Math.max(1, maxY - minY);
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  const scale = worldHeight / bboxH;

  // Pseudo-random deterministic generator for crisp reproducible grain
  let rng = 133791;
  const rand = () => {
    rng = (rng * 16807) % 2147483647;
    return (rng - 1) / 2147483646;
  };

  for (let i = 0; i < targetCount; i++) {
    // Pick candidate with subtle luminance acceptance
    let chosen = candidates[Math.floor(rand() * candidates.length)];
    for (let tries = 0; tries < 2; tries++) {
      const next = candidates[Math.floor(rand() * candidates.length)];
      if (next.weight > chosen.weight) {
        chosen = next;
        break;
      }
    }

    const jx = (rand() - 0.5) * 1.18;
    const jy = (rand() - 0.5) * 1.18;
    const nx = (chosen.u - centerX) / (bboxW * 0.5);
    const ny = (chosen.v - centerY) / (bboxH * 0.5);

    const px = (chosen.u + jx - centerX) * scale + xShift;
    const py = -(chosen.v + jy - centerY) * scale + yOffset;

    // Volumetric sculptural Z depth from curvature + luminance + subtle grain thickness
    const radialCurve = Math.max(0, 1.0 - (nx * nx * 0.72 + ny * ny * 0.42));
    const frontZ = (chosen.lum * 0.65 + radialCurve * 0.55) * depthStrength;
    const pz = frontZ + (rand() - 0.5) * depthStrength * 0.42 - depthStrength * 0.25;

    // Sparse porous drifting grains around outer/lower edges
    const isDrifting = rand() < edgeDisperse * (0.4 + Math.abs(nx) * 0.6 + Math.max(0, ny) * 0.8);
    const driftX = isDrifting ? (rand() - 0.35) * 0.52 : 0;
    const driftY = isDrifting ? (rand() - 0.55) * 0.42 : 0;
    const driftZ = isDrifting ? (rand() - 0.5) * 0.45 : 0;

    positions[i * 3] = px + driftX;
    positions[i * 3 + 1] = py + driftY;
    positions[i * 3 + 2] = pz + driftZ;

    // Matte desert sand grading preserving natural warm shadows & highlights
    const sandTintR = Math.min(1, (chosen.r / 255) * colorBoost + 0.03);
    const sandTintG = Math.min(1, (chosen.g / 255) * colorBoost + 0.015);
    const sandTintB = Math.min(1, (chosen.b / 255) * (colorBoost * 0.94));
    const grainVar = 0.92 + rand() * 0.16;

    colors[i * 3] = Math.min(1, sandTintR * grainVar);
    colors[i * 3 + 1] = Math.min(1, sandTintG * grainVar);
    colors[i * 3 + 2] = Math.min(1, sandTintB * grainVar);

    sizes[i] = isDrifting
      ? 0.9 + rand() * 1.4
      : 1.35 + chosen.lum * 1.55 + rand() * 0.7;

    seeds[i * 3] = rand();
    seeds[i * 3 + 1] = rand();
    seeds[i * 3 + 2] = rand();
  }

  return { positions, colors, sizes, seeds, count: targetCount };
}
