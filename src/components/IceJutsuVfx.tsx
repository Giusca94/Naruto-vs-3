import { useEffect, useState, type CSSProperties } from 'react';
import type { CombatVfx } from '../game/types';
import { alignRowCanvasesToSharedBox } from './vfxSeq';

export const ICE_JUTSU_SHEET_SRC = '/assets/aistudio/download_8bc72c67.jpg';

export interface IceJutsuFrames {
  needles: string[]; // Row 0: Hyoton: Pioggia di Aghi di Ghiaccio
  mirrors: string[]; // Row 1: Hyoton: Specchi Diabolici di Ghiaccio
}

let cachedIceSheet: IceJutsuFrames | null = null;
let inflightIceSheet: Promise<IceJutsuFrames | null> | null = null;

function keyOutWhiteIce(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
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

  // Clear hollow neutral pure-white interiors (inside the mirror ring & frost crack gaps)
  // while preserving pale icy-blue reflections and mirror highlights (b > r + 5)
  for (let i = 0; i < cw * ch; i++) {
    if (visited[i]) continue;
    const p = i * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const isIcyTint = b > r + 5;
    if (!isIcyTint && min >= 246 && max - min <= 6) {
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

export function loadIceJutsuSheet(): Promise<IceJutsuFrames | null> {
  if (cachedIceSheet) return Promise.resolve(cachedIceSheet);
  if (inflightIceSheet) return inflightIceSheet;

  inflightIceSheet = new Promise<IceJutsuFrames | null>((resolve) => {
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

        // Horizontal ink projection to slice the 2 rows accurately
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
        const rows = detectSegments(rowInk, 2, 0.01);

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
            keyOutWhiteIce(fCtx, fc.width, fc.height);
            return fc;
          });
          // Row 1 (Specchi Diabolici) is a grounded same-spot ring
          if (rowIdx === 1) return alignRowCanvasesToSharedBox(canvases, 'bottom-center', 4);
          return canvases.map((fc) => cropToVisible(fc, 3));
        });

        const result: IceJutsuFrames = {
          needles: extractedRows[0],
          mirrors: extractedRows[1],
        };
        cachedIceSheet = result;
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = ICE_JUTSU_SHEET_SRC;
  });

  return inflightIceSheet;
}

export function useIceJutsuFrames(): IceJutsuFrames | null {
  const [sheet, setSheet] = useState<IceJutsuFrames | null>(cachedIceSheet);
  useEffect(() => {
    let active = true;
    loadIceJutsuSheet().then((res) => {
      if (active && res) setSheet(res);
    });
    return () => {
      active = false;
    };
  }, []);
  return sheet;
}

interface IceJutsuVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  mini?: boolean;
  side?: 'back' | 'front';
}

/** Transient 4-frame sprite-sheet animations for the 2 Hyōton (Clan Yuki) jutsus. */
export function IceJutsuVfxLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
  mini = false,
  side,
}: IceJutsuVfxLayerProps) {
  const sheet = useIceJutsuFrames();
  const iceItems = items.filter((v) => v.kind === 'ice_needles' || v.kind === 'ice_mirrors');
  if (!sheet || iceItems.length === 0) return null;

  // Keep single mirror ring enclosing the group; duplicate compact ice needle volleys per target (max 4)
  const seenArea = new Set<string>();
  let needleCount = 0;
  const renderList = iceItems.filter((fx) => {
    if (fx.kind === 'ice_mirrors') {
      if (seenArea.has(fx.kind)) return false;
      seenArea.add(fx.kind);
      return true;
    }
    const k = `needles:${fx.to.x},${fx.to.y}`;
    if (seenArea.has(k) || needleCount >= 4) return false;
    seenArea.add(k);
    needleCount++;
    return true;
  });

  return (
    <div className={`absolute inset-0 pointer-events-none overflow-hidden [container-type:size] ${side === 'back' ? 'z-[2]' : 'z-[5]'}`}>
      {renderList.map((fx, renderIdx) => {
        const x1 = isoX(fx.from.x, fx.from.y);
        const y1 = isoY(fx.from.x, fx.from.y);
        const x2 = isoX(fx.to.x, fx.to.y);
        const y2 = isoY(fx.to.x, fx.to.y);
        const pct = (x: number, y: number) => ({
          left: `${(x / viewW) * 100}%`,
          top: `${(y / viewH) * 100}%`,
        });

        // 1. HYOTON: PIOGGIA DI AGHI DI GHIACCIO (Row 0) — raffiche compatte duplicate su ogni bersaglio
        if (fx.kind === 'ice_needles') {
          if (side === 'back') return null;
          const flipX = x2 < x1 - 4 ? -1 : 1;
          const startX = x1 + flipX * (mini ? 24 : 34);
          const startY = y1 - (mini ? 30 : 44);
          const endX = x2;
          const endY = y2 - (mini ? 16 : 24);
          const dx = endX - startX;
          const dy = endY - startY;
          const flyStyle = {
            ...pct(startX, startY),
            '--wd-dx': `${(dx / viewW) * 100}cqw`,
            '--wd-dy': `${(dy / viewH) * 100}cqh`,
            '--wall-flip': `${flipX}`,
          } as CSSProperties;
          const flipStyle = { '--wall-flip': `${flipX}` } as CSSProperties;
          const showCondense = renderIdx === 0 || iceItems.filter((f) => f.kind === 'ice_needles').length === 1;

          return (
            <div key={fx.id} className="absolute inset-0">
              {showCondense && (
                <img src={sheet.needles[0]} alt="" aria-hidden="true" style={pct(x1 + flipX * (mini ? 18 : 26), y1 - (mini ? 26 : 36))} className={`absolute h-auto select-none icfx-needles-0 drop-shadow-[0_0_8px_rgba(125,211,252,0.55)] ${mini ? 'w-[18%]' : 'w-[7.2%] max-w-[76px] min-w-[44px]'}`} />
              )}
              <img src={sheet.needles[1]} alt="" aria-hidden="true" style={flyStyle} className={`absolute h-auto select-none icfx-needles-1 drop-shadow-[0_0_10px_rgba(186,230,253,0.65)] ${mini ? 'w-[24%]' : 'w-[10.4%] max-w-[108px] min-w-[62px]'}`} />
              <img src={sheet.needles[2]} alt="" aria-hidden="true" style={{ ...pct(x2, y2 + (mini ? 4 : 6)), ...flipStyle }} className={`absolute h-auto select-none icfx-needles-2 drop-shadow-[0_0_10px_rgba(125,211,252,0.6)] ${mini ? 'w-[28%]' : 'w-[11.8%] max-w-[122px] min-w-[70px]'}`} />
              <img src={sheet.needles[3]} alt="" aria-hidden="true" style={pct(x2, y2 + (mini ? 5 : 8))} className={`absolute h-auto select-none icfx-needles-3 ${mini ? 'w-[26%]' : 'w-[11.2%] max-w-[116px] min-w-[66px]'}`} />
            </div>
          );
        }

        // 2. HYOTON: SPECCHI DIABOLICI DI GHIACCIO (Row 1) — pixel-locked bottom-center, DUAL LAYER (Back + Front)
        if (fx.kind === 'ice_mirrors') {
          const groundPos = pct(x2, y2 + (mini ? 5 : 8));
          const dualCls = side === 'back' ? 'vfx-dual-back' : side === 'front' ? 'vfx-dual-front' : '';
          const cls = `${mini ? 'w-[34%]' : 'w-[21%] max-w-[218px] min-w-[122px]'} ${dualCls}`;
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.mirrors[0]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none icfx-mirrors-0 ${cls}`} />
              <img src={sheet.mirrors[1]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none icfx-mirrors-1 ${cls}`} />
              <img src={sheet.mirrors[2]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none icfx-mirrors-2 drop-shadow-[0_0_14px_rgba(125,211,252,0.58)] ${cls}`} />
              <img src={sheet.mirrors[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none icfx-mirrors-3 drop-shadow-[0_0_12px_rgba(186,230,253,0.55)] ${cls}`} />
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
