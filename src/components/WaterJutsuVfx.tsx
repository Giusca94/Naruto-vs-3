import { useEffect, useState, type CSSProperties } from 'react';
import type { CombatVfx, GridPos, PersistentVfx } from '../game/types';
import { alignRowCanvasesToSharedBox, getCompactClusterOffsets } from './vfxSeq';

export const WATER_JUTSU_SHEET_SRC = '/assets/aistudio/download_f6de6b87.jpg';

export interface WaterJutsuFrames {
  mist: string[];   // Row 0: Velo di Nebbia
  wall: string[];   // Row 1: Muro Acquatico
  prison: string[]; // Row 2: Prigione Acquatica
  dragon: string[]; // Row 3: Drago Acquatico
  wave: string[];   // Row 4: Grande Onda Esplosiva
}

let cachedSheet: WaterJutsuFrames | null = null;
let inflightSheet: Promise<WaterJutsuFrames | null> | null = null;

function keyOutWhitePreserveMist(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  isMistRow: boolean
) {
  const imageData = ctx.getImageData(0, 0, cw, ch);
  const d = imageData.data;
  const visited = new Uint8Array(cw * ch);
  const stack: number[] = [];

  const isBgPixel = (idx: number) => {
    const p = idx * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (isMistRow) {
      // Remove both pure white backdrop AND the flat pale blue-gray diamond floor plate
      // (stops cleanly at the mist clouds' darker outlined edges)
      return min >= 204 && max - min <= 28;
    }
    return min >= 234 && max - min <= 15;
  };

  // Sample the flat pale diamond color from non-white edge-adjacent light pixels on mist row
  // so trapped pockets between wispy tendrils (especially frame 3) also get cleared cleanly.
  const diamondSum = [0, 0, 0];
  let diamondCount = 0;

  const pushIfBg = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= cw || y >= ch) return;
    const idx = y * cw + x;
    if (visited[idx]) return;
    if (isBgPixel(idx)) {
      visited[idx] = 1;
      stack.push(idx);
      if (isMistRow) {
        const p = idx * 4;
        const mn = Math.min(d[p], d[p + 1], d[p + 2]);
        if (mn < 245 && y > ch * 0.45) {
          diamondSum[0] += d[p];
          diamondSum[1] += d[p + 1];
          diamondSum[2] += d[p + 2];
          diamondCount++;
        }
      }
    }
  };

  for (let x = 0; x < cw; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, ch - 1);
  }
  for (let y = 0; y < ch; y++) {
    pushIfBg(0, y);
    pushIfBg(cw - 1, y);
  }

  while (stack.length > 0) {
    const idx = stack.pop()!;
    d[idx * 4 + 3] = 0;
    const x = idx % cw;
    const y = (idx - x) / cw;
    pushIfBg(x + 1, y);
    pushIfBg(x - 1, y);
    pushIfBg(x, y + 1);
    pushIfBg(x, y - 1);
  }

  if (isMistRow) {
    // Clear any trapped flat diamond pockets that match the sampled floor plate color
    if (diamondCount > 30) {
      const dr = diamondSum[0] / diamondCount;
      const dg = diamondSum[1] / diamondCount;
      const db = diamondSum[2] / diamondCount;
      for (let i = 0; i < cw * ch; i++) {
        if (visited[i]) continue;
        const p = i * 4;
        const r = d[p];
        const g = d[p + 1];
        const b = d[p + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const dist = Math.abs(r - dr) + Math.abs(g - dg) + Math.abs(b - db);
        if (dist <= 16 && min >= 204 && max - min <= 26) {
          visited[i] = 1;
          d[p + 3] = 0;
        }
      }
    }
    // Also clear tiny trapped pure-white background gaps strictly in the lower half under wisps
    for (let y = Math.floor(ch * 0.55); y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const i = y * cw + x;
        if (visited[i]) continue;
        const p = i * 4;
        const r = d[p];
        const g = d[p + 1];
        const b = d[p + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (min >= 244 && max - min <= 8) {
          visited[i] = 1;
          d[p + 3] = 0;
        }
      }
    }
  } else {
    // Clear trapped pure-white islands inside water arcs/swirls/dragon whiskers
    for (let i = 0; i < cw * ch; i++) {
      if (visited[i]) continue;
      const p = i * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (min >= 247 && max - min <= 6) {
        visited[i] = 1;
        d[p + 3] = 0;
      }
    }
  }

  // Soft 1px feather on border pixels to prevent white/gray halo
  for (let y = 1; y < ch - 1; y++) {
    for (let x = 1; x < cw - 1; x++) {
      const idx = y * cw + x;
      if (visited[idx]) continue;
      const p = idx * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const min = Math.min(r, g, b);
      const max = Math.max(r, g, b);
      if (min < (isMistRow ? 188 : 216) || max - min > (isMistRow ? 30 : 22)) continue;
      const touchesBg =
        visited[idx - 1] || visited[idx + 1] || visited[idx - cw] || visited[idx + cw];
      if (touchesBg) {
        d[p + 3] = Math.round(d[p + 3] * (isMistRow ? 0.25 : 0.3));
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

function stripWaveDiamondBase(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  colIdx: number
) {
  if (colIdx >= 3) return; // Frame 3 is organic ground ripples with no diamond tile
  const imageData = ctx.getImageData(0, 0, cw, ch);
  const d = imageData.data;

  // Find visible opaque bounds after white background removal
  let minX = cw;
  let maxX = 0;
  let minY = ch;
  let maxY = 0;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (d[(y * cw + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const cx = (minX + maxX) / 2;

  // Pass 1: Edge-connected BFS clearing flat cyan-teal diamond floor pixels in lower half
  const isFlatTileCyan = (idx: number) => {
    const p = idx * 4;
    if (d[p + 3] <= 20) return false;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    // Protect bright white wave foam crests and very dark navy crest outlines
    const isWhiteFoam = min >= 216 && max - min <= 24;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (isWhiteFoam || lum < 102) return false;
    return b >= g - 10 && g >= r + 6 && b - r >= 14 && lum >= 122;
  };

  const visited = new Uint8Array(cw * ch);
  const stack: number[] = [];
  const startY = Math.floor(minY + bh * 0.48);

  const trySeed = (x: number, y: number) => {
    if (x < 0 || y < startY || x >= cw || y >= ch) return;
    const idx = y * cw + x;
    if (visited[idx]) return;
    if (isFlatTileCyan(idx)) {
      visited[idx] = 1;
      stack.push(idx);
    }
  };

  for (let y = startY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const idx = y * cw + x;
      if (d[idx * 4 + 3] <= 20) continue;
      // Seed strictly from outer edge pixels touching transparency
      const touchesEdge =
        x === 0 ||
        x === cw - 1 ||
        y === ch - 1 ||
        d[(idx - 1) * 4 + 3] <= 20 ||
        d[(idx + 1) * 4 + 3] <= 20 ||
        d[(idx + cw) * 4 + 3] <= 20;
      if (touchesEdge) trySeed(x, y);
    }
  }

  while (stack.length > 0) {
    const idx = stack.pop()!;
    d[idx * 4 + 3] = 0;
    const x = idx % cw;
    const y = (idx - x) / cw;
    // Do not climb into the upper curling wave crest
    if (y > minY + bh * 0.56) trySeed(x, y - 1);
    trySeed(x + 1, y);
    trySeed(x - 1, y);
    trySeed(x, y + 1);
  }

  // Pass 2: Smooth elliptical lower cutout to remove any ripple-separated flat diamond corners
  // and rigid straight diagonal isometric edges while preserving white foam & upper wave crest.
  const baseLineY = minY + bh * (colIdx === 2 ? 0.62 : 0.54);
  const radX = bw * (colIdx === 2 ? 0.44 : 0.36);
  const radY = bh * (colIdx === 2 ? 0.34 : 0.28);

  for (let y = Math.floor(baseLineY); y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const idx = y * cw + x;
      const p = idx * 4;
      const a = d[p + 3];
      if (a === 0) continue;

      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const isBrightFoam = min >= 218 && max - min <= 22;

      const nx = (x - cx) / radX;
      const ny = (y - baseLineY) / radY;
      const dist = Math.hypot(nx, ny);

      if (colIdx === 2 && isBrightFoam && y < minY + bh * 0.86) continue;

      if (dist >= 1.0) {
        d[p + 3] = 0;
      } else if (dist > 0.78) {
        const t = (1.0 - dist) / 0.22;
        d[p + 3] = Math.round(a * t * t);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

function cropToVisible(srcCanvas: HTMLCanvasElement, pad = 4): string {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d');
  if (!ctx) return '';
  const d = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return srcCanvas.toDataURL('image/png');
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const oCtx = out.getContext('2d');
  if (!oCtx) return srcCanvas.toDataURL('image/png');
  oCtx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return out.toDataURL('image/png');
}

function detectSegments(proj: Uint32Array, count: number, minGapRatio = 0.01): Array<[number, number]> {
  const len = proj.length;
  const segs: Array<[number, number]> = [];
  let inSeg = false;
  let start = 0;
  const minSegLen = Math.max(8, Math.floor(len * 0.05));
  const minThreshold = Math.max(1, Math.floor(len * minGapRatio * 0.05));

  for (let i = 0; i < len; i++) {
    if (proj[i] > minThreshold && !inSeg) {
      inSeg = true;
      start = i;
    } else if (proj[i] <= minThreshold && inSeg) {
      if (i - start >= minSegLen) segs.push([start, i - 1]);
      inSeg = false;
    }
  }
  if (inSeg && len - start >= minSegLen) segs.push([start, len - 1]);

  if (segs.length === count) return segs;

  // Fallback to even slices when gaps are slightly bridged
  return Array.from({ length: count }, (_, idx) => [
    Math.floor((len * idx) / count),
    Math.floor((len * (idx + 1)) / count) - 1,
  ]);
}

export function loadWaterJutsuSheet(): Promise<WaterJutsuFrames | null> {
  if (cachedSheet) return Promise.resolve(cachedSheet);
  if (inflightSheet) return inflightSheet;

  inflightSheet = new Promise<WaterJutsuFrames | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const raw = ctx.getImageData(0, 0, w, h).data;

        // Horizontal ink projection to find the 5 clean rows
        const rowInk = new Uint32Array(h);
        for (let y = 0; y < h; y++) {
          let c = 0;
          for (let x = 0; x < w; x++) {
            const p = (y * w + x) * 4;
            const mn = Math.min(raw[p], raw[p + 1], raw[p + 2]);
            const mx = Math.max(raw[p], raw[p + 1], raw[p + 2]);
            if (mn < 240 || mx - mn > 10) c++;
          }
          rowInk[y] = c;
        }
        const rows = detectSegments(rowInk, 5, 0.01);

        const extractedRows: string[][] = rows.map(([ry1, ry2], rowIdx) => {
          const rh = Math.max(1, ry2 - ry1 + 1);
          const colInk = new Uint32Array(w);
          for (let x = 0; x < w; x++) {
            let c = 0;
            for (let y = ry1; y <= ry2; y++) {
              const p = (y * w + x) * 4;
              const mn = Math.min(raw[p], raw[p + 1], raw[p + 2]);
              const mx = Math.max(raw[p], raw[p + 1], raw[p + 2]);
              if (mn < 240 || mx - mn > 10) c++;
            }
            colInk[x] = c;
          }
          // Evenly divide each row into 4 frame bands if segments aren't strictly 4
          const detectedCols = detectSegments(colInk, 4, 0.008);
          const cols: Array<[number, number]> =
            detectedCols.length === 4
              ? detectedCols
              : [0, 1, 2, 3].map((i) => [Math.floor((w * i) / 4), Math.floor((w * (i + 1)) / 4) - 1]);

          const isMistRow = rowIdx === 0;
          const isWaveRow = rowIdx === 4;
          const canvases = cols.map(([cx1, cx2], colIdx) => {
            const pad = 4;
            const sx = Math.max(0, cx1 - pad);
            const sy = Math.max(0, ry1 - pad);
            const sw = Math.min(w - sx, cx2 - cx1 + 1 + pad * 2);
            const sh = Math.min(h - sy, rh + pad * 2);
            const fc = document.createElement('canvas');
            fc.width = Math.max(1, sw);
            fc.height = Math.max(1, sh);
            const fCtx = fc.getContext('2d')!;
            fCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            keyOutWhitePreserveMist(fCtx, fc.width, fc.height, isMistRow);
            if (isWaveRow && colIdx < 3) {
              stripWaveDiamondBase(fCtx, fc.width, fc.height, colIdx);
            }
            return fc;
          });
          // Same-spot metamorphosis rows (mist, wall, prison) lock to a shared box
          if (rowIdx === 0) return alignRowCanvasesToSharedBox(canvases, 'center', 4);
          if (rowIdx === 1 || rowIdx === 2) return alignRowCanvasesToSharedBox(canvases, 'bottom-center', 4);
          return canvases.map((fc) => cropToVisible(fc, 3));
        });

        const result: WaterJutsuFrames = {
          mist: extractedRows[0],
          wall: extractedRows[1],
          prison: extractedRows[2],
          dragon: extractedRows[3],
          wave: extractedRows[4],
        };
        cachedSheet = result;
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = WATER_JUTSU_SHEET_SRC;
  });

  return inflightSheet;
}

export function useWaterJutsuFrames(): WaterJutsuFrames | null {
  const [sheet, setSheet] = useState<WaterJutsuFrames | null>(cachedSheet);
  useEffect(() => {
    let active = true;
    loadWaterJutsuSheet().then((res) => {
      if (active && res) setSheet(res);
    });
    return () => {
      active = false;
    };
  }, []);
  return sheet;
}

/** Computes a point slightly IN FRONT of the unit token toward the attacker (or facing direction). */
function getWallFrontOffset(
  anchor: GridPos,
  facingFrom: GridPos | undefined,
  isoX: (gx: number, gy: number) => number,
  isoY: (gx: number, gy: number) => number
): { x: number; y: number; flipX: number } {
  const ax = isoX(anchor.x, anchor.y);
  const ay = isoY(anchor.x, anchor.y);
  if (facingFrom && (facingFrom.x !== anchor.x || facingFrom.y !== anchor.y)) {
    const fx = isoX(facingFrom.x, facingFrom.y);
    const fy = isoY(facingFrom.x, facingFrom.y);
    const dx = fx - ax;
    const dy = fy - ay;
    const len = Math.hypot(dx, dy) || 1;
    // Place wall cleanly 28px in front of the token toward the attacker
    const dist = Math.min(34, Math.max(24, len * 0.25));
    return {
      x: ax + (dx / len) * dist,
      y: ay + (dy / len) * dist + 2,
      flipX: dx < -2 ? -1 : 1,
    };
  }
  return { x: ax + 26, y: ay + 4, flipX: 1 };
}

interface WaterJutsuVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  mini?: boolean;
  side?: 'back' | 'front';
}

/** Transient 4-frame cast/attack sprite-sheet animations for all 5 new Suiton jutsus. */
export function WaterJutsuVfxLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
  mini = false,
  side,
}: WaterJutsuVfxLayerProps) {
  const sheet = useWaterJutsuFrames();
  const waterItems = items.filter((v) =>
    v.kind === 'water_mist' ||
    v.kind === 'water_wall' ||
    v.kind === 'water_prison' ||
    v.kind === 'water_dragon' ||
    v.kind === 'water_wave'
  );
  if (!sheet || waterItems.length === 0) return null;

  // Deduplicate AoE casts per phase so mist and wave render their compact cluster cleanly once
  const seenArea = new Set<string>();
  const renderList = waterItems.filter((fx) => {
    if (fx.kind === 'water_mist' || fx.kind === 'water_wave') {
      const key = `${fx.kind}:${fx.phase || 'cast'}`;
      if (seenArea.has(key)) return false;
      seenArea.add(key);
    }
    return true;
  });

  const dualCls = side === 'back' ? 'vfx-dual-back' : side === 'front' ? 'vfx-dual-front' : '';

  return (
    <div className={`absolute inset-0 pointer-events-none overflow-hidden [container-type:size] ${side === 'back' ? 'z-[2]' : 'z-[5]'}`}>
      {renderList.map((fx) => {
        const x1 = isoX(fx.from.x, fx.from.y);
        const y1 = isoY(fx.from.x, fx.from.y);
        const x2 = isoX(fx.to.x, fx.to.y);
        const y2 = isoY(fx.to.x, fx.to.y);
        const isEnd = fx.phase === 'end';
        const pct = (x: number, y: number) => ({
          left: `${(x / viewW) * 100}%`,
          top: `${(y / viewH) * 100}%`,
        });

        // 1. VELO DI NEBBIA (Row 0) — GROUND
        if (fx.kind === 'water_mist') {
          if (side === 'front') return null;
          const patches = mini ? [{ ox: 0, oy: 0, scale: 1 }] : getCompactClusterOffsets(3, 66, 32);
          const miniCls = 'w-[34%]';
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                {patches.map((p, idx) => (
                  <img
                    key={idx}
                    src={sheet.mist[3]}
                    alt=""
                    aria-hidden="true"
                    style={{ ...pct(x2 + p.ox, y2 + p.oy), width: mini ? undefined : `${16.8 * p.scale}%`, maxWidth: mini ? undefined : `${Math.round(175 * p.scale)}px` }}
                    className={`absolute h-auto select-none vfx-end-mist ${mini ? miniCls : 'min-w-[82px]'}`}
                  />
                ))}
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              {patches.map((p, idx) => {
                const pos = pct(x2 + p.ox, y2 + p.oy);
                const sizeStyle = mini ? pos : { ...pos, width: `${16.8 * p.scale}%`, maxWidth: `${Math.round(175 * p.scale)}px` };
                const sizeCls = mini ? miniCls : 'min-w-[82px]';
                return (
                  <div key={idx} className="absolute inset-0">
                    <img src={sheet.mist[0]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none wvfx-mist-0 ${sizeCls}`} />
                    <img src={sheet.mist[1]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none wvfx-mist-1 ${sizeCls}`} />
                    <img src={sheet.mist[2]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none wvfx-mist-2 ${sizeCls}`} />
                    {mini && (
                      <img src={sheet.mist[3]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none wvfx-mist-3 ${sizeCls}`} />
                    )}
                  </div>
                );
              })}
            </div>
          );
        }

        // 2. MURO ACQUATICO (Row 1) — DUAL LAYER davanti al difensore (F3 solo a fine tecnica)
        if (fx.kind === 'water_wall') {
          const wallPos = getWallFrontOffset(fx.to, fx.facingFrom, isoX, isoY);
          const pos = pct(wallPos.x, wallPos.y);
          const style: CSSProperties = { ...pos, '--wall-flip': `${wallPos.flipX}` } as CSSProperties;
          const cls = `${mini ? 'w-[30%]' : 'w-[13.2%] max-w-[138px] min-w-[80px]'} ${dualCls}`;
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                <img src={sheet.wall[3]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none vfx-end-wall ${cls}`} />
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.wall[0]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none wvfx-wall-0 ${cls}`} />
              <img src={sheet.wall[1]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none wvfx-wall-1 ${cls}`} />
              <img src={sheet.wall[2]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none wvfx-wall-2 drop-shadow-[0_0_8px_rgba(56,189,248,0.55)] ${cls}`} />
              {mini && (
                <img src={sheet.wall[3]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none wvfx-wall-3 ${cls}`} />
              )}
            </div>
          );
        }

        // 3. PRIGIONE ACQUATICA (Row 2) — DUAL LAYER attorno al bersaglio (F3 solo a fine tecnica)
        if (fx.kind === 'water_prison') {
          const pos = pct(x2, y2 + 4);
          const cls = `${mini ? 'w-[24%]' : 'w-[10.2%] max-w-[106px] min-w-[58px]'} ${dualCls}`;
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                <img src={sheet.prison[3]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none vfx-end-prison ${cls}`} />
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.prison[0]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none wvfx-prison-0 ${cls}`} />
              <img src={sheet.prison[1]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none wvfx-prison-1 ${cls}`} />
              <img src={sheet.prison[2]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none wvfx-prison-2 drop-shadow-[0_0_8px_rgba(56,189,248,0.5)] ${cls}`} />
              {mini && (
                <img src={sheet.prison[3]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none wvfx-prison-3 ${cls}`} />
              )}
            </div>
          );
        }

        // 4. DRAGO ACQUATICO (Row 3) — FRONT
        if (fx.kind === 'water_dragon') {
          if (side === 'back') return null;
          const flipY = x2 < x1 - 4 ? -1 : 1;
          const startX = x1 + flipY * (mini ? 9 : 14);
          const startY = y1 - (mini ? 34 : 46);
          const endX = x2;
          const endY = y2 - (mini ? 22 : 30);
          const dx = endX - startX;
          const dy = endY - startY;
          const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
          const dxPct = (dx / viewW) * 100;
          const dyPct = (dy / viewH) * 100;
          const flyStyle = {
            ...pct(startX, startY),
            '--wd-dx': `${dxPct}cqw`,
            '--wd-dy': `${dyPct}cqh`,
            '--wd-rot': `${Math.max(-30, Math.min(30, rawAngle * 0.45))}deg`,
            '--wd-flipy': `${flipY}`,
          } as CSSProperties;
          return (
            <div key={fx.id} className="absolute inset-0">
              {/* Frame 0: Whirlpool vortex at caster's feet */}
              <img
                src={sheet.dragon[0]}
                alt=""
                aria-hidden="true"
                style={pct(x1, y1 + 4)}
                className={`absolute h-auto select-none wvfx-dragon-0 ${mini ? 'w-[18%]' : 'w-[7.6%] max-w-[80px] min-w-[46px]'}`}
              />
              {/* Frame 1: Water dragon soaring from mouth toward target */}
              <img
                src={sheet.dragon[1]}
                alt=""
                aria-hidden="true"
                style={flyStyle}
                className={`absolute h-auto select-none wvfx-dragon-1 drop-shadow-[0_0_10px_rgba(14,165,233,0.7)] ${mini ? 'w-[27%]' : 'w-[13.0%] max-w-[136px] min-w-[74px]'}`}
              />
              {/* Frame 2: Dragon biting impact burst */}
              <img
                src={sheet.dragon[2]}
                alt=""
                aria-hidden="true"
                style={{
                  ...pct(x2, y2 - (mini ? 20 : 28)),
                  '--wall-flip': `${flipY}`,
                } as CSSProperties}
                className={`absolute h-auto select-none wvfx-dragon-2 drop-shadow-[0_0_10px_rgba(125,211,252,0.8)] ${mini ? 'w-[24%]' : 'w-[11.0%] max-w-[115px] min-w-[64px]'}`}
              />
              {/* Frame 3: Ground crown splash at target feet */}
              <img
                src={sheet.dragon[3]}
                alt=""
                aria-hidden="true"
                style={pct(x2, y2 + (mini ? 4 : 6))}
                className={`absolute h-auto select-none wvfx-dragon-3 ${mini ? 'w-[21%]' : 'w-[9.6%] max-w-[100px] min-w-[56px]'}`}
              />
            </div>
          );
        }

        // 5. GRANDE ONDA ESPLOSIVA (Row 4) — GROUND
        if (fx.kind === 'water_wave') {
          if (side === 'front') return null;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const dist = Math.hypot(dx, dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;
          const flipX = dx < -4 ? -1 : 1;
          const wStyle = { '--wall-flip': `${flipX}` } as CSSProperties;

          // Step positions along the cone vector from the caster (~1, ~2.1, ~3.2, ~3.4 cells)
          const px = -uy;
          const py = ux;
          const d0 = mini ? dist * 0.24 : Math.min(dist * 0.28, 56);
          const d1 = mini ? dist * 0.56 : Math.min(dist * 0.62, 122);
          const d2 = mini ? dist * 0.90 : Math.min(dist * 0.95, 190);
          const d3 = mini ? dist * 0.95 : Math.min(dist, 200);
          const flankOffsets = mini ? [0] : [-44, 0, 44];

          return (
            <div key={fx.id} className="absolute inset-0">
              <img
                src={sheet.wave[0]}
                alt=""
                aria-hidden="true"
                style={{ ...pct(x1 + ux * d0, y1 + uy * d0 - (mini ? 18 : 26)), ...wStyle }}
                className={`absolute h-auto select-none wvfx-wave-0 ${mini ? 'w-[22%]' : 'w-[9.5%] max-w-[100px] min-w-[58px]'}`}
              />
              <img
                src={sheet.wave[1]}
                alt=""
                aria-hidden="true"
                style={{ ...pct(x1 + ux * d1, y1 + uy * d1 + (mini ? 4 : 6)), ...wStyle }}
                className={`absolute h-auto select-none wvfx-wave-1 ${mini ? 'w-[28%]' : 'w-[13.5%] max-w-[140px] min-w-[78px]'}`}
              />
              {flankOffsets.map((off, idx) => (
                <img
                  key={`w2-${idx}`}
                  src={sheet.wave[2]}
                  alt=""
                  aria-hidden="true"
                  style={{ ...pct(x1 + ux * d2 + px * off, y1 + uy * d2 + py * off + (mini ? 4 : 6)), ...wStyle }}
                  className={`absolute h-auto select-none wvfx-wave-2 drop-shadow-[0_0_10px_rgba(56,189,248,0.62)] ${mini ? 'w-[34%]' : off === 0 ? 'w-[14.2%] max-w-[148px] min-w-[86px]' : 'w-[11.2%] max-w-[118px] min-w-[68px]'}`}
                />
              ))}
              {flankOffsets.map((off, idx) => (
                <img
                  key={`w3-${idx}`}
                  src={sheet.wave[3]}
                  alt=""
                  aria-hidden="true"
                  style={pct(x1 + ux * d3 + px * off, y1 + uy * d3 + py * off + (mini ? 6 : 12))}
                  className={`absolute h-auto select-none wvfx-wave-3 ${mini ? 'w-[32%]' : off === 0 ? 'w-[14.0%] max-w-[146px] min-w-[84px]' : 'w-[10.8%] max-w-[114px] min-w-[66px]'}`}
                />
              ))}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

interface WaterJutsuPersistentLayerProps {
  items: PersistentVfx[];
  playerPos: GridPos;
  enemyPosMap: Record<string, GridPos>;
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  layer: 'ground' | 'front';
  side?: 'back' | 'front';
}

/**
 * Renders ongoing turn-duration water effects directly on the tactical arena:
 * - layer='ground': Velo di Nebbia (Frame 2) and Grande Onda flood puddle (Frame 3)
 * - layer='front': Muro Acquatico & Prigione Acquatica (DUAL LAYER)
 */
export function WaterJutsuPersistentLayer({
  items,
  playerPos,
  enemyPosMap,
  isoX,
  isoY,
  viewW,
  viewH,
  layer,
  side,
}: WaterJutsuPersistentLayerProps) {
  const sheet = useWaterJutsuFrames();
  if (!sheet || items.length === 0) return null;

  const filtered = items.filter((pv) =>
    layer === 'ground'
      ? pv.kind === 'water_mist' || pv.kind === 'water_wave'
      : pv.kind === 'water_wall' || pv.kind === 'water_prison'
  );
  if (filtered.length === 0) return null;

  const pct = (x: number, y: number) => ({
    left: `${(x / viewW) * 100}%`,
    top: `${(y / viewH) * 100}%`,
  });

  const resolvePos = (pv: PersistentVfx): GridPos => {
    if (pv.targetSide === 'player') return playerPos;
    if (pv.targetSide === 'enemy' && pv.targetId && enemyPosMap[pv.targetId]) {
      return enemyPosMap[pv.targetId];
    }
    return pv.anchor;
  };
  const dualCls = side === 'back' ? 'vfx-dual-back' : side === 'front' ? 'vfx-dual-front' : '';

  return (
    <div
      className={`absolute inset-0 pointer-events-none overflow-hidden ${
        layer === 'ground' || side === 'back' ? 'z-[2]' : 'z-[4]'
      }`}
    >
      {filtered.map((pv) => {
        const unitPos = resolvePos(pv);
        const ax = isoX(unitPos.x, unitPos.y);
        const ay = isoY(unitPos.x, unitPos.y);
        const turnsLabel = pv.rounds === 1 ? '1t' : `${pv.rounds}t`;

        if (pv.kind === 'water_mist') {
          if (pv.cells && pv.cells.length > 0) {
            return (
              <div key={pv.id} className="absolute inset-0">
                {pv.cells.map((c, idx) => (
                  <div
                    key={`${c.x},${c.y}`}
                    style={{
                      position: 'absolute',
                      ...pct(isoX(c.x, c.y), isoY(c.x, c.y)),
                      transform: 'translate(-50%, -55%)',
                      width: '8.6%',
                      maxWidth: '90px',
                    }}
                    className="min-w-[48px]"
                  >
                    <img
                      src={sheet.mist[2]}
                      alt=""
                      aria-hidden="true"
                      style={{ animationDelay: `${idx * 65}ms` }}
                      className="w-full h-auto select-none opacity-36 vfx-persist-breathe"
                    />
                    {idx === 0 && (
                      <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-2 px-1.5 py-0.5 rounded bg-sky-950/85 text-sky-100 border border-sky-300/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                        Nebbia · {turnsLabel}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            );
          }
          const patches = getCompactClusterOffsets(3, 66, 32);
          return (
            <div key={pv.id} className="absolute inset-0">
              {patches.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    position: 'absolute',
                    ...pct(ax + p.ox, ay + p.oy),
                    transform: 'translate(-50%, -55%)',
                    width: `${16.8 * p.scale}%`,
                    maxWidth: `${Math.round(175 * p.scale)}px`,
                  }}
                  className="min-w-[82px]"
                >
                  <img
                    src={sheet.mist[2]}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-auto select-none opacity-38 vfx-persist-breathe"
                  />
                  {idx === 0 && (
                    <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-2 px-1.5 py-0.5 rounded bg-sky-950/85 text-sky-100 border border-sky-300/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                      Nebbia · {turnsLabel}
                    </span>
                  )}
                </div>
              ))}
            </div>
          );
        }

        if (pv.kind === 'water_wave') {
          if (pv.cells && pv.cells.length > 0) {
            return (
              <div key={pv.id} className="absolute inset-0">
                {pv.cells.map((c, idx) => (
                  <div
                    key={`${c.x},${c.y}`}
                    style={{
                      position: 'absolute',
                      ...pct(isoX(c.x, c.y), isoY(c.x, c.y) + 6),
                      transform: 'translate(-50%, -50%)',
                      width: '8.2%',
                      maxWidth: '86px',
                    }}
                    className="min-w-[46px]"
                  >
                    <img
                      src={sheet.wave[3]}
                      alt=""
                      aria-hidden="true"
                      style={{ animationDelay: `${idx * 65}ms` }}
                      className="w-full h-auto select-none opacity-52 vfx-persist-breathe"
                    />
                    {idx === 0 && (
                      <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-2 px-1.5 py-0.5 rounded bg-sky-950/80 text-sky-100 border border-sky-300/50 text-[9px] font-bold tabular-nums whitespace-nowrap">
                        Acqua · {turnsLabel}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            );
          }
          return (
            <div
              key={pv.id}
              style={{
                position: 'absolute',
                ...pct(ax, ay + 10),
                transform: 'translate(-50%, -50%)',
              }}
              className="w-[18.5%] max-w-[192px] min-w-[104px]"
            >
              <img
                src={sheet.wave[3]}
                alt=""
                aria-hidden="true"
                className="w-full h-auto select-none opacity-58 vfx-persist-breathe"
              />
              <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-2 px-1.5 py-0.5 rounded bg-sky-950/80 text-sky-100 border border-sky-300/50 text-[9px] font-bold tabular-nums whitespace-nowrap">
                Acqua · {turnsLabel}
              </span>
            </div>
          );
        }

        if (pv.kind === 'water_wall') {
          const wp = getWallFrontOffset(unitPos, pv.facingFrom, isoX, isoY);
          return (
            <div
              key={pv.id}
              style={{
                position: 'absolute',
                ...pct(wp.x, wp.y),
                transform: `translate(-50%, -88%) scaleX(${wp.flipX})`,
                zIndex: 18 + Math.round(unitPos.x + unitPos.y),
              }}
              className="w-[13.2%] max-w-[138px] min-w-[80px] wvfx-persist-wall"
            >
              <img
                src={sheet.wall[2]}
                alt=""
                aria-hidden="true"
                className={`w-full h-auto select-none opacity-94 drop-shadow-[0_0_8px_rgba(56,189,248,0.6)] ${dualCls}`}
              />
              {side !== 'back' && (
                <span
                  style={{ transform: `translateX(-50%) scaleX(${wp.flipX})` }}
                  className="absolute left-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-cyan-950/90 text-cyan-100 border border-cyan-300/70 text-[9px] font-bold tabular-nums shadow whitespace-nowrap"
                >
                  Muro · {turnsLabel}
                </span>
              )}
            </div>
          );
        }

        if (pv.kind === 'water_prison') {
          return (
            <div
              key={pv.id}
              style={{
                position: 'absolute',
                ...pct(ax, ay + 4),
                transform: 'translate(-50%, -72%)',
                zIndex: 25 + Math.round(unitPos.x + unitPos.y),
              }}
              className="w-[10.2%] max-w-[106px] min-w-[58px]"
            >
              <img
                src={sheet.prison[2]}
                alt=""
                aria-hidden="true"
                className={`w-full h-auto select-none opacity-50 drop-shadow-[0_0_8px_rgba(56,189,248,0.5)] vfx-persist-breathe ${dualCls}`}
              />
              {side !== 'back' && (
                <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-sky-950/90 text-sky-100 border border-sky-300/70 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                  Prigione · {turnsLabel}
                </span>
              )}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
