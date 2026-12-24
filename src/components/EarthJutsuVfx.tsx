import { useEffect, useState, type CSSProperties } from 'react';
import type { CombatVfx, GridPos, PersistentVfx } from '../game/types';
import { alignRowCanvasesToSharedBox, getCompactClusterOffsets } from './vfxSeq';

export const EARTH_JUTSU_SHEET_SRC = '/assets/aistudio/download_878c9fc6.jpg';

export interface EarthJutsuFrames {
  wall: string[];       // Row 0: Muro di Roccia
  headhunter: string[]; // Row 1: Decapitazione del Sottosuolo
  swamp: string[];      // Row 2: Palude degli Inferi
  golem: string[];      // Row 3: Golem di Roccia
  pillars: string[];    // Row 4: Prigione dei Pilastri Montani
}

let cachedEarthSheet: EarthJutsuFrames | null = null;
let inflightEarthSheet: Promise<EarthJutsuFrames | null> | null = null;

function keyOutWhiteEarth(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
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
    return min >= 232 && max - min <= 18;
  };

  const pushIfBg = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= cw || y >= ch) return;
    const idx = y * cw + x;
    if (visited[idx]) return;
    if (isBgPixel(idx)) {
      visited[idx] = 1;
      stack.push(idx);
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

  // Clear neutral pure-white gaps inside cracks/pillars/golem armpits while preserving warm tan/beige dust highlights
  for (let i = 0; i < cw * ch; i++) {
    if (visited[i]) continue;
    const p = i * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (r <= b + 7 && min >= 245 && max - min <= 6) {
      visited[i] = 1;
      d[p + 3] = 0;
    }
  }

  // Soft 1px feather on border pixels to avoid white halo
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
      if (min < 214 || max - min > 24) continue;
      const touchesBg =
        visited[idx - 1] || visited[idx + 1] || visited[idx - cw] || visited[idx + cw];
      if (touchesBg) {
        d[p + 3] = Math.round(d[p + 3] * 0.28);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

function cropToVisible(srcCanvas: HTMLCanvasElement, pad = 3): string {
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

  return Array.from({ length: count }, (_, idx) => [
    Math.floor((len * idx) / count),
    Math.floor((len * (idx + 1)) / count) - 1,
  ]);
}

export function loadEarthJutsuSheet(): Promise<EarthJutsuFrames | null> {
  if (cachedEarthSheet) return Promise.resolve(cachedEarthSheet);
  if (inflightEarthSheet) return inflightEarthSheet;

  inflightEarthSheet = new Promise<EarthJutsuFrames | null>((resolve) => {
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

        const rowInk = new Uint32Array(h);
        for (let y = 0; y < h; y++) {
          let c = 0;
          for (let x = 0; x < w; x++) {
            const p = (y * w + x) * 4;
            const mn = Math.min(raw[p], raw[p + 1], raw[p + 2]);
            const mx = Math.max(raw[p], raw[p + 1], raw[p + 2]);
            if (mn < 238 || mx - mn > 12) c++;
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
              if (mn < 238 || mx - mn > 12) c++;
            }
            colInk[x] = c;
          }
          const detectedCols = detectSegments(colInk, 4, 0.008);
          const cols: Array<[number, number]> =
            detectedCols.length === 4
              ? detectedCols
              : [0, 1, 2, 3].map((i) => [Math.floor((w * i) / 4), Math.floor((w * (i + 1)) / 4) - 1]);

          const canvases = cols.map(([cx1, cx2]) => {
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
            keyOutWhiteEarth(fCtx, fc.width, fc.height);
            return fc;
          });
          // Same-spot metamorphosis rows (wall, headhunter, swamp, pillars) lock to shared box
          if (rowIdx === 2) return alignRowCanvasesToSharedBox(canvases, 'center', 4);
          if (rowIdx === 0 || rowIdx === 1 || rowIdx === 4) {
            return alignRowCanvasesToSharedBox(canvases, 'bottom-center', 4);
          }
          return canvases.map((fc) => cropToVisible(fc, 3));
        });

        const result: EarthJutsuFrames = {
          wall: extractedRows[0],
          headhunter: extractedRows[1],
          swamp: extractedRows[2],
          golem: extractedRows[3],
          pillars: extractedRows[4],
        };
        cachedEarthSheet = result;
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = EARTH_JUTSU_SHEET_SRC;
  });

  return inflightEarthSheet;
}

export function useEarthJutsuFrames(): EarthJutsuFrames | null {
  const [sheet, setSheet] = useState<EarthJutsuFrames | null>(cachedEarthSheet);
  useEffect(() => {
    let active = true;
    loadEarthJutsuSheet().then((res) => {
      if (active && res) setSheet(res);
    });
    return () => {
      active = false;
    };
  }, []);
  return sheet;
}

/** Places Muro di Roccia slightly IN FRONT of the defending token toward the attacker. */
function getEarthWallFrontOffset(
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
    const dist = Math.min(34, Math.max(24, len * 0.25));
    return {
      x: ax + (dx / len) * dist,
      y: ay + (dy / len) * dist + 2,
      flipX: dx < -2 ? -1 : 1,
    };
  }
  return { x: ax + 26, y: ay + 4, flipX: 1 };
}

interface EarthJutsuVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  mini?: boolean;
  side?: 'back' | 'front';
}

/** Transient 4-frame sprite-sheet animations for all 5 Doton jutsus. */
export function EarthJutsuVfxLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
  mini = false,
  side,
}: EarthJutsuVfxLayerProps) {
  const sheet = useEarthJutsuFrames();
  const earthItems = items.filter((v) =>
    v.kind === 'earth_wall' ||
    v.kind === 'earth_headhunter' ||
    v.kind === 'earth_swamp' ||
    v.kind === 'earth_golem' ||
    v.kind === 'earth_pillars'
  );
  if (!sheet || earthItems.length === 0) return null;

  // Deduplicate swamp per phase (it renders a 3-patch cluster); allow per-target compact pillars!
  const seenKey = new Set<string>();
  let pillarCount = 0;
  const renderList = earthItems.filter((fx) => {
    const phase = fx.phase || 'cast';
    if (fx.kind === 'earth_swamp') {
      const k = `swamp:${phase}`;
      if (seenKey.has(k)) return false;
      seenKey.add(k);
      return true;
    }
    if (fx.kind === 'earth_pillars') {
      const k = `pillars:${phase}:${fx.to.x},${fx.to.y}`;
      if (seenKey.has(k)) return false;
      if (phase === 'cast' && pillarCount >= 4) return false;
      seenKey.add(k);
      if (phase === 'cast') pillarCount++;
      return true;
    }
    return true;
  });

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

        // 1. MURO DI ROCCIA (Row 0) — DUAL LAYER davanti al token difensore
        if (fx.kind === 'earth_wall') {
          const wp = getEarthWallFrontOffset(fx.to, fx.facingFrom, isoX, isoY);
          const pos = pct(wp.x, wp.y);
          const style = { ...pos, '--wall-flip': `${wp.flipX}` } as CSSProperties;
          const dualCls = side === 'back' ? 'vfx-dual-back' : side === 'front' ? 'vfx-dual-front' : '';
          const cls = `${mini ? 'w-[31%]' : 'w-[13.6%] max-w-[142px] min-w-[82px]'} ${dualCls}`;
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                <img src={sheet.wall[3]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none vfx-end-wall ${cls}`} />
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.wall[0]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none erfx-wall-0 ${cls}`} />
              <img src={sheet.wall[1]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none erfx-wall-1 ${cls}`} />
              <img src={sheet.wall[2]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none erfx-wall-2 drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] ${cls}`} />
              {mini && sheet.wall[3] && (
                <img src={sheet.wall[3]} alt="" aria-hidden="true" style={style} className={`absolute h-auto select-none erfx-wall-3 ${cls}`} />
              )}
            </div>
          );
        }

        // 2. DECAPITAZIONE DEL SOTTOSUOLO (Row 1) — GROUND
        if (fx.kind === 'earth_headhunter') {
          if (side === 'front') return null;
          const groundPos = pct(x2, y2 + (mini ? 4 : 6));
          const cls = mini ? 'w-[22%]' : 'w-[9.2%] max-w-[96px] min-w-[54px]';
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.headhunter[0]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none erfx-hole-0 ${cls}`} />
              <img src={sheet.headhunter[1]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none erfx-hole-1 ${cls}`} />
              <img src={sheet.headhunter[2]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none erfx-hole-2 ${cls}`} />
              <img src={sheet.headhunter[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none erfx-hole-3 ${cls}`} />
            </div>
          );
        }

        // 3. PALUDE DEGLI INFERI (Row 2) — GROUND con pozze discrete PER-CELLA
        if (fx.kind === 'earth_swamp') {
          if (side === 'front') return null;
          const patches = mini ? [{ ox: 0, oy: 0, scale: 1 }] : getCompactClusterOffsets(3, 56, 26);
          const miniCls = 'w-[34%]';
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                {patches.map((p, idx) => (
                  <img
                    key={idx}
                    src={sheet.swamp[3]}
                    alt=""
                    aria-hidden="true"
                    style={{ ...pct(x2 + p.ox, y2 + 8 + p.oy), width: mini ? undefined : `${13.4 * p.scale}%`, maxWidth: mini ? undefined : `${Math.round(140 * p.scale)}px` }}
                    className={`absolute h-auto select-none vfx-end-ground ${mini ? miniCls : 'min-w-[74px]'}`}
                  />
                ))}
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              {patches.map((p, idx) => {
                const pos = pct(x2 + p.ox, y2 + (mini ? 4 : 8) + p.oy);
                const sizeStyle = mini ? pos : { ...pos, width: `${13.4 * p.scale}%`, maxWidth: `${Math.round(140 * p.scale)}px` };
                const sizeCls = mini ? miniCls : 'min-w-[74px]';
                return (
                  <div key={idx} className="absolute inset-0">
                    <img src={sheet.swamp[0]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none erfx-swamp-0 ${sizeCls}`} />
                    <img src={sheet.swamp[1]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none erfx-swamp-1 ${sizeCls}`} />
                    <img src={sheet.swamp[2]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none erfx-swamp-2 ${sizeCls}`} />
                    {mini && sheet.swamp[3] && (
                      <img src={sheet.swamp[3]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none erfx-swamp-3 ${sizeCls}`} />
                    )}
                  </div>
                );
              })}
            </div>
          );
        }

        // 4. GOLEM DI ROCCIA (Row 3) — FRONT
        if (fx.kind === 'earth_golem') {
          if (side === 'back') return null;
          const flipX = x2 < x1 - 4 ? -1 : 1;
          const spawnX = x1 + flipX * (mini ? 24 : 38);
          const spawnY = y1 + (mini ? 2 : 4);
          const dx = x2 - spawnX;
          const dy = y2 - spawnY;
          const chargeStyle = {
            ...pct(spawnX, spawnY),
            '--wd-dx': `${(dx / viewW) * 100}cqw`,
            '--wd-dy': `${(dy / viewH) * 100}cqh`,
            '--wall-flip': `${flipX}`,
          } as CSSProperties;
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.golem[0]} alt="" aria-hidden="true" style={pct(spawnX, spawnY)} className={`absolute h-auto select-none erfx-golem-0 ${mini ? 'w-[21%]' : 'w-[8.8%] max-w-[92px] min-w-[52px]'}`} />
              <img src={sheet.golem[1]} alt="" aria-hidden="true" style={chargeStyle} className={`absolute h-auto select-none erfx-golem-1 drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] ${mini ? 'w-[25%]' : 'w-[10.4%] max-w-[108px] min-w-[60px]'}`} />
              <img src={sheet.golem[2]} alt="" aria-hidden="true" style={{ ...pct(x2, y2 + (mini ? 2 : 4)), '--wall-flip': `${flipX}` } as CSSProperties} className={`absolute h-auto select-none erfx-golem-2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)] ${mini ? 'w-[28%]' : 'w-[11.4%] max-w-[118px] min-w-[66px]'}`} />
              <img src={sheet.golem[3]} alt="" aria-hidden="true" style={pct(x2, y2 + (mini ? 4 : 6))} className={`absolute h-auto select-none erfx-golem-3 ${mini ? 'w-[24%]' : 'w-[10.2%] max-w-[106px] min-w-[58px]'}`} />
            </div>
          );
        }

        // 5. PRIGIONE DEI PILASTRI MONTANI (Row 4) — DUAL LAYER compatto per ogni bersaglio colpito (F3 SOLO a fine tecnica!)
        if (fx.kind === 'earth_pillars') {
          const groundPos = pct(x2, y2 + (mini ? 4 : 6));
          const dualCls = side === 'back' ? 'vfx-dual-back' : side === 'front' ? 'vfx-dual-front' : '';
          const cls = `${mini ? 'w-[34%]' : 'w-[13.6%] max-w-[142px] min-w-[78px]'} ${dualCls}`;
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                <img src={sheet.pillars[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none vfx-end-pillars ${cls}`} />
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.pillars[0]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none erfx-pillars-0 ${cls}`} />
              <img src={sheet.pillars[1]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none erfx-pillars-1 ${cls}`} />
              <img src={sheet.pillars[2]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none erfx-pillars-2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)] ${cls}`} />
              {mini && sheet.pillars[3] && (
                <img src={sheet.pillars[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none erfx-pillars-3 ${cls}`} />
              )}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

interface EarthJutsuPersistentLayerProps {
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
 * Renders ongoing turn-duration Earth effects directly on the arena:
 * - layer='ground': Palude degli Inferi (Frame 2)
 * - layer='front': Muro di Roccia & Prigione dei Pilastri Montani (DUAL LAYER)
 */
export function EarthJutsuPersistentLayer({
  items,
  playerPos,
  enemyPosMap,
  isoX,
  isoY,
  viewW,
  viewH,
  layer,
  side,
}: EarthJutsuPersistentLayerProps) {
  const sheet = useEarthJutsuFrames();
  if (!sheet || items.length === 0) return null;

  const filtered = items.filter((pv) =>
    layer === 'ground'
      ? pv.kind === 'earth_swamp'
      : pv.kind === 'earth_wall' || pv.kind === 'earth_pillars'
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

        if (pv.kind === 'earth_swamp') {
          if (pv.cells && pv.cells.length > 0) {
            return (
              <div key={pv.id} className="absolute inset-0">
                {pv.cells.map((c, idx) => (
                  <div
                    key={`${c.x},${c.y}`}
                    style={{
                      position: 'absolute',
                      ...pct(isoX(c.x, c.y), isoY(c.x, c.y) + 4),
                      transform: 'translate(-50%, -56%)',
                      width: '8.2%',
                      maxWidth: '86px',
                    }}
                    className="min-w-[46px]"
                  >
                    <img
                      src={sheet.swamp[2]}
                      alt=""
                      aria-hidden="true"
                      style={{ animationDelay: `${idx * 70}ms` }}
                      className="w-full h-auto select-none opacity-58 vfx-persist-breathe"
                    />
                    {idx === 0 && (
                      <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-2 px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-100 border border-amber-500/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                        Palude · {turnsLabel}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            );
          }
          const patches = getCompactClusterOffsets(3, 56, 26);
          return (
            <div key={pv.id} className="absolute inset-0">
              {patches.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    position: 'absolute',
                    ...pct(ax + p.ox, ay + 8 + p.oy),
                    transform: 'translate(-50%, -56%)',
                    width: `${13.4 * p.scale}%`,
                    maxWidth: `${Math.round(140 * p.scale)}px`,
                  }}
                  className="min-w-[74px]"
                >
                  <img
                    src={sheet.swamp[2]}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-auto select-none opacity-62 vfx-persist-breathe"
                  />
                  {idx === 0 && (
                    <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-2 px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-100 border border-amber-500/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                      Palude · {turnsLabel}
                    </span>
                  )}
                </div>
              ))}
            </div>
          );
        }

        if (pv.kind === 'earth_wall') {
          const wp = getEarthWallFrontOffset(unitPos, pv.facingFrom, isoX, isoY);
          return (
            <div
              key={pv.id}
              style={{
                position: 'absolute',
                ...pct(wp.x, wp.y),
                transform: `translate(-50%, -88%) scaleX(${wp.flipX})`,
                zIndex: 18 + Math.round(unitPos.x + unitPos.y),
              }}
              className="w-[13.6%] max-w-[142px] min-w-[82px] erfx-persist-wall"
            >
              <img
                src={sheet.wall[2]}
                alt=""
                aria-hidden="true"
                className={`w-full h-auto select-none opacity-96 drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] ${dualCls}`}
              />
              {side !== 'back' && (
                <span
                  style={{ transform: `translateX(-50%) scaleX(${wp.flipX})` }}
                  className="absolute left-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-stone-900/90 text-amber-100 border border-amber-400/70 text-[9px] font-bold tabular-nums shadow whitespace-nowrap"
                >
                  Muro · {turnsLabel}
                </span>
              )}
            </div>
          );
        }

        if (pv.kind === 'earth_pillars') {
          return (
            <div
              key={pv.id}
              style={{
                position: 'absolute',
                ...pct(ax, ay + 6),
                transform: 'translate(-50%, -84%)',
                zIndex: 25 + Math.round(unitPos.x + unitPos.y),
              }}
              className="w-[13.6%] max-w-[142px] min-w-[78px]"
            >
              <img
                src={sheet.pillars[2]}
                alt=""
                aria-hidden="true"
                className={`w-full h-auto select-none opacity-62 drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] vfx-persist-breathe ${dualCls}`}
              />
              {side !== 'back' && (
                <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-stone-900/90 text-amber-100 border border-amber-400/70 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                  Pilastri · {turnsLabel}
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
