import { useEffect, useState, type CSSProperties } from 'react';
import type { CombatVfx, GridPos, PersistentVfx } from '../game/types';
import { alignRowCanvasesToSharedBox } from './vfxSeq';

export const WIND_JUTSU_SHEET_SRC = '/assets/aistudio/image_e119506e.png';

export interface WindJutsuFrames {
  gust: string[];     // Row 0: Folata di Vento
  veil: string[];     // Row 1: Velo del Vento
  blade: string[];    // Row 2: Lama del Vento
  vortex: string[];   // Row 3: Vortice Tagliente
  shuriken: string[]; // Row 4: Rasenshuriken
}

let cachedWindSheet: WindJutsuFrames | null = null;
let inflightWindSheet: Promise<WindJutsuFrames | null> | null = null;

function keyOutWhiteWind(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  preserveBrightCore: boolean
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

  // Clear trapped pure-white islands inside loops/swirls, while protecting glowing cyan cores (e.g. Rasenshuriken orb)
  if (!preserveBrightCore) {
    for (let i = 0; i < cw * ch; i++) {
      if (visited[i]) continue;
      const p = i * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const isCoolGlow = b > r + 4 || g > r + 5;
      if (!isCoolGlow && min >= 246 && max - min <= 6) {
        visited[i] = 1;
        d[p + 3] = 0;
      }
    }
  }

  // Soft 1px feather on border pixels to avoid faint white halo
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

export function loadWindJutsuSheet(): Promise<WindJutsuFrames | null> {
  if (cachedWindSheet) return Promise.resolve(cachedWindSheet);
  if (inflightWindSheet) return inflightWindSheet;

  inflightWindSheet = new Promise<WindJutsuFrames | null>((resolve) => {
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

        // Horizontal ink projection to slice the 5 rows accurately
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
            // Protect the luminous inner white-cyan core of the Rasenshuriken orb (row 4, col 0) and dome (row 4, col 2)
            const preserveBrightCore = rowIdx === 4 && (colIdx === 0 || colIdx === 2);
            keyOutWhiteWind(fCtx, fc.width, fc.height, preserveBrightCore);
            return fc;
          });
          // Same-spot metamorphosis rows (veil, vortex) lock to shared bottom-center box
          if (rowIdx === 1 || rowIdx === 3) {
            return alignRowCanvasesToSharedBox(canvases, 'bottom-center', 4);
          }
          return canvases.map((fc) => cropToVisible(fc, 3));
        });

        const result: WindJutsuFrames = {
          gust: extractedRows[0],
          veil: extractedRows[1],
          blade: extractedRows[2],
          vortex: extractedRows[3],
          shuriken: extractedRows[4],
        };
        cachedWindSheet = result;
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = WIND_JUTSU_SHEET_SRC;
  });

  return inflightWindSheet;
}

export function useWindJutsuFrames(): WindJutsuFrames | null {
  const [sheet, setSheet] = useState<WindJutsuFrames | null>(cachedWindSheet);
  useEffect(() => {
    let active = true;
    loadWindJutsuSheet().then((res) => {
      if (active && res) setSheet(res);
    });
    return () => {
      active = false;
    };
  }, []);
  return sheet;
}

interface WindJutsuVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  mini?: boolean;
  side?: 'back' | 'front';
}

/** Transient 4-frame cast/attack sprite-sheet animations for all 5 Fūton jutsus. */
export function WindJutsuVfxLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
  mini = false,
  side,
}: WindJutsuVfxLayerProps) {
  const sheet = useWindJutsuFrames();
  const windItems = items.filter((v) =>
    v.kind === 'wind_gust' ||
    v.kind === 'wind_veil' ||
    v.kind === 'wind_blade' ||
    v.kind === 'wind_vortex' ||
    v.kind === 'rasenshuriken'
  );
  if (!sheet || windItems.length === 0) return null;

  // Keep single Rasenshuriken dome enclosing the group; duplicate compact vortices per target (max 3)
  const seenArea = new Set<string>();
  let vortexCount = 0;
  const renderList = windItems.filter((fx) => {
    if (fx.kind === 'rasenshuriken') {
      if (seenArea.has(fx.kind)) return false;
      seenArea.add(fx.kind);
      return true;
    }
    if (fx.kind === 'wind_vortex') {
      const k = `vortex:${fx.to.x},${fx.to.y}`;
      if (seenArea.has(k) || vortexCount >= 3) return false;
      seenArea.add(k);
      vortexCount++;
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

        // 1. FOLATA DI VENTO (Row 0) — Medio (14m), Singolo
        // Frame 0 parte dai piedi; proiettile dalla bocca; impatto al torso; scia leggera; opacità ridotta
        if (fx.kind === 'wind_gust') {
          if (side === 'back') return null;
          const flipX = x2 < x1 - 4 ? -1 : 1;
          const startX = x1 + flipX * (mini ? 7 : 10);
          const startY = y1 - (mini ? 35 : 46);
          const endX = x2;
          const endY = y2 - (mini ? 22 : 30);
          const dx = endX - startX;
          const dy = endY - startY;
          const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
          // Frame 1 artwork is naturally angled ~+22deg down-right; subtract 22deg so its tip points straight along trajectory
          const projAngle =
            dx < -4 ? (rawAngle > 0 ? rawAngle - 180 : rawAngle + 180) : rawAngle;
          const flyStyle = {
            ...pct(startX, startY),
            '--wd-dx': `${(dx / viewW) * 100}cqw`,
            '--wd-dy': `${(dy / viewH) * 100}cqh`,
            '--wd-rot': `${Math.max(-78, Math.min(78, projAngle - 22 * flipX))}deg`,
            '--wall-flip': `${flipX}`,
          } as CSSProperties;
          return (
            <div key={fx.id} className="absolute inset-0">
              {/* Frame 0: Swirling gust rising from caster's feet */}
              <img
                src={sheet.gust[0]}
                alt=""
                aria-hidden="true"
                style={pct(x1, y1 + (mini ? 2 : 4))}
                className={`absolute h-auto select-none wdfx-gust-0 ${mini ? 'w-[16%]' : 'w-[6.2%] max-w-[66px] min-w-[38px]'}`}
              />
              {/* Frame 1: Compressed wind bullet flying from mouth toward target */}
              <img
                src={sheet.gust[1]}
                alt=""
                aria-hidden="true"
                style={flyStyle}
                className={`absolute h-auto select-none wdfx-gust-1 drop-shadow-[0_0_8px_rgba(110,231,183,0.45)] ${mini ? 'w-[19%]' : 'w-[7.2%] max-w-[76px] min-w-[44px]'}`}
              />
              {/* Frame 2: X-slash impact burst on target chest */}
              <img
                src={sheet.gust[2]}
                alt=""
                aria-hidden="true"
                style={pct(x2, endY)}
                className={`absolute h-auto select-none wdfx-gust-2 drop-shadow-[0_0_10px_rgba(167,243,208,0.5)] ${mini ? 'w-[21%]' : 'w-[8.2%] max-w-[86px] min-w-[48px]'}`}
              />
              {/* Frame 3: Dissipating wind wisps near target */}
              <img
                src={sheet.gust[3]}
                alt=""
                aria-hidden="true"
                style={pct(x2, y2 - (mini ? 4 : 6))}
                className={`absolute h-auto select-none wdfx-gust-3 ${mini ? 'w-[20%]' : 'w-[7.6%] max-w-[80px] min-w-[46px]'}`}
              />
            </div>
          );
        }

        // 2. VELO DEL VENTO (Row 1) — pixel-locked bottom-center DUAL LAYER attorno allo shinobi (F3 solo a fine tecnica)
        if (fx.kind === 'wind_veil') {
          const groundPos = pct(x1, y1 + (mini ? 2 : 4));
          const dualCls = side === 'back' ? 'vfx-dual-back' : side === 'front' ? 'vfx-dual-front' : '';
          const cls = `${mini ? 'w-[24%]' : 'w-[9.6%] max-w-[100px] min-w-[54px]'} ${dualCls}`;
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                <img src={sheet.veil[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none vfx-end-veil ${cls}`} />
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.veil[0]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none wdfx-veil-0 ${cls}`} />
              <img src={sheet.veil[1]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none wdfx-veil-1 ${cls}`} />
              <img src={sheet.veil[2]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none wdfx-veil-2 drop-shadow-[0_0_8px_rgba(110,231,183,0.45)] ${cls}`} />
              {mini && (
                <img src={sheet.veil[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none wdfx-veil-3 ${cls}`} />
              )}
            </div>
          );
        }

        // 3. LAMA DEL VENTO (Row 2) — Lungo (20m), Singolo
        // Frame 0 sfera rotante all'altezza di mani/petto; Frame 1 lama a mezzaluna in volo; Frame 2 X-taglio; Frame 3 puff a terra
        if (fx.kind === 'wind_blade') {
          if (side === 'back') return null;
          const flipX = x2 < x1 - 4 ? -1 : 1;
          const startX = x1 + flipX * (mini ? 7 : 10);
          const startY = y1 - (mini ? 28 : 36);
          const endX = x2;
          const endY = y2 - (mini ? 20 : 28);
          const dx = endX - startX;
          const dy = endY - startY;
          const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
          const adjAngle = dx < -4 ? Math.max(-28, Math.min(28, (rawAngle > 0 ? rawAngle - 180 : rawAngle + 180) * 0.4)) : Math.max(-28, Math.min(28, rawAngle * 0.4));
          const flyStyle = {
            ...pct(startX, startY),
            '--wd-dx': `${(dx / viewW) * 100}cqw`,
            '--wd-dy': `${(dy / viewH) * 100}cqh`,
            '--wd-rot': `${adjAngle}deg`,
            '--wall-flip': `${flipX}`,
          } as CSSProperties;
          return (
            <div key={fx.id} className="absolute inset-0">
              {/* Frame 0: Spinning chakra wind orb at caster's hands/chest */}
              <img
                src={sheet.blade[0]}
                alt=""
                aria-hidden="true"
                style={pct(startX, startY)}
                className={`absolute h-auto select-none wdfx-blade-0 ${mini ? 'w-[15%]' : 'w-[5.8%] max-w-[62px] min-w-[36px]'}`}
              />
              {/* Frame 1: Sweeping wind crescent flying toward target */}
              <img
                src={sheet.blade[1]}
                alt=""
                aria-hidden="true"
                style={flyStyle}
                className={`absolute h-auto select-none wdfx-blade-1 drop-shadow-[0_0_10px_rgba(110,231,183,0.6)] ${mini ? 'w-[22%]' : 'w-[9.2%] max-w-[96px] min-w-[54px]'}`}
              />
              {/* Frame 2: Large X-slash impact burst */}
              <img
                src={sheet.blade[2]}
                alt=""
                aria-hidden="true"
                style={pct(x2, endY)}
                className={`absolute h-auto select-none wdfx-blade-2 drop-shadow-[0_0_12px_rgba(167,243,208,0.68)] ${mini ? 'w-[24%]' : 'w-[10%] max-w-[104px] min-w-[58px]'}`}
              />
              {/* Frame 3: Dissipating wind puffs at target feet */}
              <img
                src={sheet.blade[3]}
                alt=""
                aria-hidden="true"
                style={pct(x2, y2 + (mini ? 3 : 5))}
                className={`absolute h-auto select-none wdfx-blade-3 ${mini ? 'w-[22%]' : 'w-[9%] max-w-[94px] min-w-[52px]'}`}
              />
            </div>
          );
        }

        // 4. VORTICE TAGLIENTE (Row 3) — pixel-locked bottom-center compatto duplicato su ogni bersaglio colpito
        if (fx.kind === 'wind_vortex') {
          if (side === 'back') return null;
          const groundPos = pct(x2, y2 + (mini ? 6 : 8));
          const cls = mini ? 'w-[30%]' : 'w-[14.2%] max-w-[148px] min-w-[82px]';
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.vortex[0]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none wdfx-vortex-0 ${cls}`} />
              <img src={sheet.vortex[1]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none wdfx-vortex-1 ${cls}`} />
              <img src={sheet.vortex[2]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none wdfx-vortex-2 drop-shadow-[0_0_12px_rgba(110,231,183,0.58)] ${cls}`} />
              <img src={sheet.vortex[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none wdfx-vortex-3 ${cls}`} />
            </div>
          );
        }

        // 5. RASENSHURIKEN (Row 4) — Lungo (24m), Sfera 6m (raggio 3 caselle ≈ 7 caselle ≈ 390px)
        // Frame 0 sfera sulla mano alzata; Frame 1 shuriken rotante in volo; Frame 2 cupola; Frame 3 onda d'urto a terra; opacità leggermente ridotta
        if (fx.kind === 'rasenshuriken') {
          if (side === 'back') return null;
          const flipX = x2 < x1 - 4 ? -1 : 1;
          const startX = x1 + flipX * (mini ? 8 : 10);
          const startY = y1 - (mini ? 36 : 48);
          const endX = x2;
          const endY = y2 - (mini ? 20 : 28);
          const dx = endX - startX;
          const dy = endY - startY;
          const flyStyle = {
            ...pct(startX, startY),
            '--wd-dx': `${(dx / viewW) * 100}cqw`,
            '--wd-dy': `${(dy / viewH) * 100}cqh`,
          } as CSSProperties;
          return (
            <div key={fx.id} className="absolute inset-0">
              {/* Frame 0: Luminous Rasenshuriken wind orb in caster's raised hand */}
              <img
                src={sheet.shuriken[0]}
                alt=""
                aria-hidden="true"
                style={pct(startX, startY)}
                className={`absolute h-auto select-none wdfx-shuriken-0 drop-shadow-[0_0_12px_rgba(125,211,252,0.75)] ${mini ? 'w-[15%]' : 'w-[5.8%] max-w-[62px] min-w-[36px]'}`}
              />
              {/* Frame 1: Four-bladed Rasenshuriken hurtling toward target */}
              <img
                src={sheet.shuriken[1]}
                alt=""
                aria-hidden="true"
                style={flyStyle}
                className={`absolute h-auto select-none wdfx-shuriken-1 drop-shadow-[0_0_10px_rgba(165,243,252,0.72)] ${mini ? 'w-[20%]' : 'w-[8.2%] max-w-[86px] min-w-[50px]'}`}
              />
              {/* Frame 2: Massive Sfera 6m expanding wind dome explosion (slightly translucent) */}
              <img
                src={sheet.shuriken[2]}
                alt=""
                aria-hidden="true"
                style={pct(x2, y2 + (mini ? 4 : 8))}
                className={`absolute h-auto select-none wdfx-shuriken-2 drop-shadow-[0_0_16px_rgba(110,231,183,0.48)] ${mini ? 'w-[37%]' : 'w-[27.5%] max-w-[286px] min-w-[150px]'}`}
              />
              {/* Frame 3: Wide ground shockwave ring (slightly translucent) */}
              <img
                src={sheet.shuriken[3]}
                alt=""
                aria-hidden="true"
                style={pct(x2, y2 + (mini ? 6 : 10))}
                className={`absolute h-auto select-none wdfx-shuriken-3 ${mini ? 'w-[38%]' : 'w-[28.5%] max-w-[296px] min-w-[156px]'}`}
              />
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

interface WindJutsuPersistentLayerProps {
  items: PersistentVfx[];
  playerPos: GridPos;
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  side?: 'back' | 'front';
}

/**
 * Renders ongoing turn-duration Wind effects on the tactical arena:
 * - Velo del Vento (Frame 2) softly orbiting the player while concentration lasts (DUAL LAYER).
 */
export function WindJutsuPersistentLayer({
  items,
  playerPos,
  isoX,
  isoY,
  viewW,
  viewH,
  side,
}: WindJutsuPersistentLayerProps) {
  const sheet = useWindJutsuFrames();
  const veilItems = items.filter((pv) => pv.kind === 'wind_veil');
  if (!sheet || veilItems.length === 0) return null;

  const ax = isoX(playerPos.x, playerPos.y);
  const ay = isoY(playerPos.x, playerPos.y);
  const pos = {
    left: `${(ax / viewW) * 100}%`,
    top: `${((ay + 4) / viewH) * 100}%`,
  };
  const dualCls = side === 'back' ? 'vfx-dual-back' : side === 'front' ? 'vfx-dual-front' : '';

  return (
    <div className={`absolute inset-0 pointer-events-none overflow-hidden ${side === 'back' ? 'z-[2]' : 'z-[4]'}`}>
      {veilItems.map((pv) => {
        const turnsLabel = pv.rounds === 1 ? '1t' : `${pv.rounds}t`;
        return (
          <div
            key={pv.id}
            style={{
              position: 'absolute',
              ...pos,
              transform: 'translate(-50%, -74%)',
              zIndex: 24 + Math.round(playerPos.x + playerPos.y),
            }}
            className="w-[9.6%] max-w-[100px] min-w-[54px]"
          >
            <img
              src={sheet.veil[2]}
              alt=""
              aria-hidden="true"
              className={`w-full h-auto select-none opacity-44 drop-shadow-[0_0_8px_rgba(110,231,183,0.45)] vfx-persist-breathe ${dualCls}`}
            />
            {side !== 'back' && (
              <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-emerald-950/90 text-emerald-100 border border-emerald-300/70 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                Velo · {turnsLabel}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
