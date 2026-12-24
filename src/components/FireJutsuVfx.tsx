import { useEffect, useState, type CSSProperties } from 'react';
import type { CombatVfx, GridPos, PersistentVfx } from '../game/types';
import { alignRowCanvasesToSharedBox, getCompactClusterOffsets } from './vfxSeq';

export const FIRE_JUTSU_SHEET_SRC = '/assets/aistudio/download_3edda1b1.jpg';

export interface FireJutsuFrames {
  ball: string[];         // Row 0: Palla di Fuoco Suprema
  phoenix: string[];      // Row 1: Fiamme della Fenice
  ash: string[];          // Row 2: Nuvola di Cenere Ardente
  dragon: string[];       // Row 3: Drago di Fuoco Supremo
  annihilation: string[]; // Row 4: Annientamento di Fuoco
}

let cachedFireSheet: FireJutsuFrames | null = null;
let inflightFireSheet: Promise<FireJutsuFrames | null> | null = null;

function keyOutWhiteFire(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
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

  // Clear trapped pure-white neutral gaps while protecting bright warm flame cores (r > b + 6)
  for (let i = 0; i < cw * ch; i++) {
    if (visited[i]) continue;
    const p = i * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (r <= b + 6 && min >= 246 && max - min <= 6) {
      visited[i] = 1;
      d[p + 3] = 0;
    }
  }

  // Soft 1px feather on border pixels to prevent white halo around flames/smoke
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

export function loadFireJutsuSheet(): Promise<FireJutsuFrames | null> {
  if (cachedFireSheet) return Promise.resolve(cachedFireSheet);
  if (inflightFireSheet) return inflightFireSheet;

  inflightFireSheet = new Promise<FireJutsuFrames | null>((resolve) => {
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
            keyOutWhiteFire(fCtx, fc.width, fc.height);
            return fc;
          });
          // Row 2 (Nuvola di Cenere Ardente) is a same-spot persistent sequence
          if (rowIdx === 2) return alignRowCanvasesToSharedBox(canvases, 'center', 4);
          return canvases.map((fc) => cropToVisible(fc, 3));
        });

        const result: FireJutsuFrames = {
          ball: extractedRows[0],
          phoenix: extractedRows[1],
          ash: extractedRows[2],
          dragon: extractedRows[3],
          annihilation: extractedRows[4],
        };
        cachedFireSheet = result;
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = FIRE_JUTSU_SHEET_SRC;
  });

  return inflightFireSheet;
}

export function useFireJutsuFrames(): FireJutsuFrames | null {
  const [sheet, setSheet] = useState<FireJutsuFrames | null>(cachedFireSheet);
  useEffect(() => {
    let active = true;
    loadFireJutsuSheet().then((res) => {
      if (active && res) setSheet(res);
    });
    return () => {
      active = false;
    };
  }, []);
  return sheet;
}

function getProjTransform(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  viewW: number,
  viewH: number,
  naturalAngleDeg: number,
  clampDeg = 60
): CSSProperties {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const flipX = dx < -4 ? -1 : 1;
  const projAngle = dx < -4 ? (rawAngle > 0 ? rawAngle - 180 : rawAngle + 180) : rawAngle;
  return {
    left: `${(x1 / viewW) * 100}%`,
    top: `${(y1 / viewH) * 100}%`,
    '--wd-dx': `${(dx / viewW) * 100}cqw`,
    '--wd-dy': `${(dy / viewH) * 100}cqh`,
    '--wd-rot': `${Math.max(-clampDeg, Math.min(clampDeg, projAngle - naturalAngleDeg * flipX))}deg`,
    '--wall-flip': `${flipX}`,
  } as CSSProperties;
}

interface FireJutsuVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  mini?: boolean;
}

/** Transient 4-frame sprite-sheet animations for all 5 Katon jutsus. */
export function FireJutsuVfxLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
  mini = false,
}: FireJutsuVfxLayerProps) {
  const sheet = useFireJutsuFrames();
  const fireItems = items.filter((v) =>
    v.kind === 'fire_ball' ||
    v.kind === 'fire_phoenix' ||
    v.kind === 'fire_ash' ||
    v.kind === 'fire_dragon' ||
    v.kind === 'fire_annihilation'
  );
  if (!sheet || fireItems.length === 0) return null;

  const seenArea = new Set<string>();
  let phoenixCount = 0;
  const renderList = fireItems.filter((fx) => {
    const phase = fx.phase || 'cast';
    if (fx.kind === 'fire_ash' || fx.kind === 'fire_annihilation') {
      const k = `${fx.kind}:${phase}`;
      if (seenArea.has(k)) return false;
      seenArea.add(k);
      return true;
    }
    if (fx.kind === 'fire_phoenix') {
      const k = `phoenix:${fx.to.x},${fx.to.y}`;
      if (seenArea.has(k) || phoenixCount >= 4) return false;
      seenArea.add(k);
      phoenixCount++;
      return true;
    }
    return true;
  });

  return (
    <div className="absolute inset-0 z-[5] pointer-events-none overflow-hidden [container-type:size]">
      {renderList.map((fx, renderIdx) => {
        const x1 = isoX(fx.from.x, fx.from.y);
        const y1 = isoY(fx.from.x, fx.from.y);
        const x2 = isoX(fx.to.x, fx.to.y);
        const y2 = isoY(fx.to.x, fx.to.y);
        const isEnd = fx.phase === 'end';
        const pct = (x: number, y: number) => ({
          left: `${(x / viewW) * 100}%`,
          top: `${(y / viewH) * 100}%`,
        });

        // 1. PALLA DI FUOCO SUPREMA (Row 0) — Medio (12m), Singolo (parte dalla bocca)
        if (fx.kind === 'fire_ball') {
          const flipX = x2 < x1 - 4 ? -1 : 1;
          const mouthX = x1 + flipX * (mini ? 8 : 12);
          const mouthY = y1 - (mini ? 40 : 52);
          const flyStyle = getProjTransform(mouthX, mouthY, x2, y2 - (mini ? 22 : 30), viewW, viewH, 18, 70);
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.ball[0]} alt="" aria-hidden="true" style={pct(mouthX, mouthY)} className={`absolute h-auto select-none frfx-ball-0 drop-shadow-[0_0_6px_rgba(249,115,22,0.68)] ${mini ? 'w-[14%]' : 'w-[5.4%] max-w-[56px] min-w-[34px]'}`} />
              <img src={sheet.ball[1]} alt="" aria-hidden="true" style={flyStyle} className={`absolute h-auto select-none frfx-ball-1 drop-shadow-[0_0_10px_rgba(251,146,60,0.75)] ${mini ? 'w-[19%]' : 'w-[7.8%] max-w-[82px] min-w-[46px]'}`} />
              <img src={sheet.ball[2]} alt="" aria-hidden="true" style={pct(x2, y2 - (mini ? 18 : 24))} className={`absolute h-auto select-none frfx-ball-2 drop-shadow-[0_0_12px_rgba(251,191,36,0.76)] ${mini ? 'w-[21%]' : 'w-[9.2%] max-w-[96px] min-w-[52px]'}`} />
              <img src={sheet.ball[3]} alt="" aria-hidden="true" style={pct(x2, y2 - (mini ? 8 : 10))} className={`absolute h-auto select-none frfx-ball-3 ${mini ? 'w-[20%]' : 'w-[8.4%] max-w-[88px] min-w-[48px]'}`} />
            </div>
          );
        }

        // 2. FIAMME DELLA FENICE (Row 1) — raffiche compatte duplicate su ogni bersaglio colpito
        if (fx.kind === 'fire_phoenix') {
          const flipX = x2 < x1 - 4 ? -1 : 1;
          const mouthX = x1 + flipX * (mini ? 8 : 12);
          const mouthY = y1 - (mini ? 40 : 52);
          const flyStyle = getProjTransform(mouthX, mouthY, x2, y2 - (mini ? 16 : 22), viewW, viewH, 22, 65);
          const showMouth = renderIdx === 0 || fireItems.filter((f) => f.kind === 'fire_phoenix').length === 1;
          return (
            <div key={fx.id} className="absolute inset-0">
              {showMouth && (
                <img src={sheet.phoenix[0]} alt="" aria-hidden="true" style={pct(mouthX, mouthY)} className={`absolute h-auto select-none frfx-phoenix-0 drop-shadow-[0_0_6px_rgba(249,115,22,0.62)] ${mini ? 'w-[12%]' : 'w-[5.0%] max-w-[52px] min-w-[32px]'}`} />
              )}
              <img src={sheet.phoenix[1]} alt="" aria-hidden="true" style={flyStyle} className={`absolute h-auto select-none frfx-phoenix-1 drop-shadow-[0_0_9px_rgba(251,146,60,0.68)] ${mini ? 'w-[22%]' : 'w-[9.8%] max-w-[102px] min-w-[58px]'}`} />
              <img src={sheet.phoenix[2]} alt="" aria-hidden="true" style={pct(x2, y2 + (mini ? 2 : 4))} className={`absolute h-auto select-none frfx-phoenix-2 drop-shadow-[0_0_10px_rgba(251,146,60,0.62)] ${mini ? 'w-[25%]' : 'w-[10.8%] max-w-[112px] min-w-[64px]'}`} />
              <img src={sheet.phoenix[3]} alt="" aria-hidden="true" style={pct(x2, y2 + (mini ? 4 : 6))} className={`absolute h-auto select-none frfx-phoenix-3 ${mini ? 'w-[24%]' : 'w-[10.2%] max-w-[106px] min-w-[60px]'}`} />
            </div>
          );
        }

        // 3. NUVOLA DI CENERE ARDENTE (Row 2) — Sfera 4m con 3 nubi compatte duplicate (F3 solo a fine tecnica)
        if (fx.kind === 'fire_ash') {
          const patches = mini ? [{ ox: 0, oy: 0, scale: 1 }] : getCompactClusterOffsets(3, 56, 26);
          const miniCls = 'w-[34%]';
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                {patches.map((p, idx) => (
                  <img
                    key={idx}
                    src={sheet.ash[3]}
                    alt=""
                    aria-hidden="true"
                    style={{ ...pct(x2 + p.ox, y2 + 4 + p.oy), width: mini ? undefined : `${13.4 * p.scale}%`, maxWidth: mini ? undefined : `${Math.round(140 * p.scale)}px` }}
                    className={`absolute h-auto select-none vfx-end-ash ${mini ? miniCls : 'min-w-[74px]'}`}
                  />
                ))}
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              {patches.map((p, idx) => {
                const pos = pct(x2 + p.ox, y2 + (mini ? 2 : 4) + p.oy);
                const sizeStyle = mini ? pos : { ...pos, width: `${13.4 * p.scale}%`, maxWidth: `${Math.round(140 * p.scale)}px` };
                const sizeCls = mini ? miniCls : 'min-w-[74px]';
                return (
                  <div key={idx} className="absolute inset-0">
                    <img src={sheet.ash[0]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none frfx-ash-0 ${sizeCls}`} />
                    <img src={sheet.ash[1]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none frfx-ash-1 ${sizeCls}`} />
                    <img src={sheet.ash[2]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none frfx-ash-2 drop-shadow-[0_0_10px_rgba(249,115,22,0.48)] ${sizeCls}`} />
                    {mini && (
                      <img src={sheet.ash[3]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none frfx-ash-3 ${sizeCls}`} />
                    )}
                  </div>
                );
              })}
            </div>
          );
        }

        // 4. DRAGO DI FUOCO SUPREMO (Row 3) — Lungo (22m), Singolo (parte dalla bocca)
        if (fx.kind === 'fire_dragon') {
          const flipX = x2 < x1 - 4 ? -1 : 1;
          const mouthX = x1 + flipX * (mini ? 9 : 14);
          const mouthY = y1 - (mini ? 36 : 48);
          const flyStyle = getProjTransform(mouthX, mouthY, x2, y2 - (mini ? 22 : 30), viewW, viewH, 0, 26);
          return (
            <div key={fx.id} className="absolute inset-0">
              <img
                src={sheet.dragon[0]}
                alt=""
                aria-hidden="true"
                style={pct(x1, y1 + (mini ? 1 : 2))}
                className={`absolute h-auto select-none frfx-dragon-0 drop-shadow-[0_0_8px_rgba(249,115,22,0.64)] ${mini ? 'w-[18%]' : 'w-[7.6%] max-w-[80px] min-w-[46px]'}`}
              />
              <img
                src={sheet.dragon[1]}
                alt=""
                aria-hidden="true"
                style={flyStyle}
                className={`absolute h-auto select-none frfx-dragon-1 drop-shadow-[0_0_10px_rgba(249,115,22,0.74)] ${mini ? 'w-[27%]' : 'w-[13.2%] max-w-[138px] min-w-[74px]'}`}
              />
              <img
                src={sheet.dragon[2]}
                alt=""
                aria-hidden="true"
                style={{ ...pct(x2, y2 - (mini ? 20 : 28)), '--wall-flip': `${flipX}` } as CSSProperties}
                className={`absolute h-auto select-none frfx-dragon-2 drop-shadow-[0_0_12px_rgba(251,191,36,0.8)] ${mini ? 'w-[24%]' : 'w-[11.2%] max-w-[116px] min-w-[64px]'}`}
              />
              <img
                src={sheet.dragon[3]}
                alt=""
                aria-hidden="true"
                style={pct(x2, y2 + (mini ? 4 : 8))}
                className={`absolute h-auto select-none frfx-dragon-3 ${mini ? 'w-[22%]' : 'w-[9.8%] max-w-[102px] min-w-[56px]'}`}
              />
            </div>
          );
        }

        // 5. ANNIENTAMENTO DI FUOCO (Row 4) — Lungo (24m), Cono 6m (si espande dall'incantatore lungo il vettore)
        if (fx.kind === 'fire_annihilation') {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const dist = Math.hypot(dx, dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;
          const flipX = dx < -4 ? -1 : 1;
          const wStyle = { '--wall-flip': `${flipX}` } as CSSProperties;

          const px = -uy;
          const py = ux;
          const d0 = mini ? dist * 0.24 : Math.min(dist * 0.28, 56);
          const d1 = mini ? dist * 0.56 : Math.min(dist * 0.62, 122);
          const d2 = mini ? dist * 0.90 : Math.min(dist * 0.95, 192);
          const d3 = mini ? dist * 0.95 : Math.min(dist, 202);
          const flankOffsets = mini ? [0] : [-44, 0, 44];

          return (
            <div key={fx.id} className="absolute inset-0">
              <img
                src={sheet.annihilation[0]}
                alt=""
                aria-hidden="true"
                style={{ ...pct(x1 + ux * d0, y1 + uy * d0 - (mini ? 18 : 24)), ...wStyle }}
                className={`absolute h-auto select-none frfx-annih-0 drop-shadow-[0_0_8px_rgba(249,115,22,0.68)] ${mini ? 'w-[22%]' : 'w-[9.5%] max-w-[100px] min-w-[58px]'}`}
              />
              <img
                src={sheet.annihilation[1]}
                alt=""
                aria-hidden="true"
                style={{ ...pct(x1 + ux * d1, y1 + uy * d1 + (mini ? 4 : 6)), ...wStyle }}
                className={`absolute h-auto select-none frfx-annih-1 drop-shadow-[0_0_10px_rgba(251,146,60,0.68)] ${mini ? 'w-[29%]' : 'w-[13.5%] max-w-[140px] min-w-[78px]'}`}
              />
              {flankOffsets.map((off, idx) => (
                <img
                  key={`a2-${idx}`}
                  src={sheet.annihilation[2]}
                  alt=""
                  aria-hidden="true"
                  style={{ ...pct(x1 + ux * d2 + px * off, y1 + uy * d2 + py * off + (mini ? 4 : 8)), ...wStyle }}
                  className={`absolute h-auto select-none frfx-annih-2 drop-shadow-[0_0_14px_rgba(249,115,22,0.58)] ${mini ? 'w-[35%]' : off === 0 ? 'w-[14.2%] max-w-[148px] min-w-[86px]' : 'w-[11.2%] max-w-[118px] min-w-[68px]'}`}
                />
              ))}
              {flankOffsets.map((off, idx) => (
                <img
                  key={`a3-${idx}`}
                  src={sheet.annihilation[3]}
                  alt=""
                  aria-hidden="true"
                  style={pct(x1 + ux * d3 + px * off, y1 + uy * d3 + py * off + (mini ? 6 : 10))}
                  className={`absolute h-auto select-none frfx-annih-3 ${mini ? 'w-[33%]' : off === 0 ? 'w-[13.8%] max-w-[144px] min-w-[82px]' : 'w-[10.8%] max-w-[114px] min-w-[66px]'}`}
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

interface FireJutsuPersistentLayerProps {
  items: PersistentVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
}

/** Persistent ground layer for Nuvola di Cenere Ardente (Frame 3, translucent so tokens remain visible). */
export function FireJutsuPersistentLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
}: FireJutsuPersistentLayerProps) {
  const sheet = useFireJutsuFrames();
  const ashItems = items.filter((pv) => pv.kind === 'fire_ash');
  if (!sheet || ashItems.length === 0) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-[2]">
      {ashItems.map((pv) => {
        const ax = isoX(pv.anchor.x, pv.anchor.y);
        const ay = isoY(pv.anchor.x, pv.anchor.y);
        const turnsLabel = pv.rounds === 1 ? '1t' : `${pv.rounds}t`;
        const cells = pv.cells && pv.cells.length > 0 ? pv.cells : null;
        if (cells) {
          return (
            <div key={pv.id} className="absolute inset-0">
              {cells.map((c, idx) => (
                <div
                  key={`${c.x},${c.y}`}
                  style={{
                    position: 'absolute',
                    left: `${(isoX(c.x, c.y) / viewW) * 100}%`,
                    top: `${((isoY(c.x, c.y) + 4) / viewH) * 100}%`,
                    transform: 'translate(-50%, -62%)',
                    width: '8.4%',
                    maxWidth: '88px',
                  }}
                  className="min-w-[48px]"
                >
                  <img
                    src={sheet.ash[2]}
                    alt=""
                    aria-hidden="true"
                    style={{ animationDelay: `${idx * 65}ms` }}
                    className="w-full h-auto select-none opacity-40 vfx-persist-breathe"
                  />
                  {idx === 0 && (
                    <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-2 px-1.5 py-0.5 rounded bg-stone-900/85 text-amber-100 border border-amber-400/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                      Cenere · {turnsLabel}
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
                  left: `${((ax + p.ox) / viewW) * 100}%`,
                  top: `${((ay + 4 + p.oy) / viewH) * 100}%`,
                  transform: 'translate(-50%, -62%)',
                  width: `${13.4 * p.scale}%`,
                  maxWidth: `${Math.round(140 * p.scale)}px`,
                }}
                className="min-w-[74px]"
              >
                <img
                  src={sheet.ash[2]}
                  alt=""
                  aria-hidden="true"
                  className="w-full h-auto select-none opacity-42 vfx-persist-breathe"
                />
                {idx === 0 && (
                  <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-2 px-1.5 py-0.5 rounded bg-stone-900/85 text-amber-100 border border-amber-400/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                    Cenere · {turnsLabel}
                  </span>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
