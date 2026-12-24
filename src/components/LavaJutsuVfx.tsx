import { useEffect, useState, type CSSProperties } from 'react';
import type { CombatVfx } from '../game/types';
import { getCompactClusterOffsets } from './vfxSeq';

export const LAVA_JUTSU_SHEET_SRC = '/assets/aistudio/download_ab8430b9.jpg';

let cachedLavaFrames: string[] | null = null;
let inflightLavaFrames: Promise<string[] | null> | null = null;

function keyOutWhiteLava(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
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

  // Clear neutral pure-white gaps while protecting warm incandescent lava glow (r > b + 6)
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

function detectCols(proj: Uint32Array, count: number): Array<[number, number]> {
  const len = proj.length;
  const segs: Array<[number, number]> = [];
  let inSeg = false;
  let start = 0;
  const minSegLen = Math.max(8, Math.floor(len * 0.05));
  for (let i = 0; i < len; i++) {
    if (proj[i] > 1 && !inSeg) {
      inSeg = true;
      start = i;
    } else if (proj[i] <= 1 && inSeg) {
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

export function loadLavaJutsuFrames(): Promise<string[] | null> {
  if (cachedLavaFrames) return Promise.resolve(cachedLavaFrames);
  if (inflightLavaFrames) return inflightLavaFrames;

  inflightLavaFrames = new Promise<string[] | null>((resolve) => {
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

        const colInk = new Uint32Array(w);
        for (let x = 0; x < w; x++) {
          let c = 0;
          for (let y = 0; y < h; y++) {
            const p = (y * w + x) * 4;
            const mn = Math.min(raw[p], raw[p + 1], raw[p + 2]);
            const mx = Math.max(raw[p], raw[p + 1], raw[p + 2]);
            if (mn < 238 || mx - mn > 12) c++;
          }
          colInk[x] = c;
        }
        const cols = detectCols(colInk, 4);
        const frames = cols.map(([cx1, cx2]) => {
          const pad = 4;
          const sx = Math.max(0, cx1 - pad);
          const sw = Math.min(w - sx, cx2 - cx1 + 1 + pad * 2);
          const fc = document.createElement('canvas');
          fc.width = Math.max(1, sw);
          fc.height = h;
          const fCtx = fc.getContext('2d')!;
          fCtx.drawImage(canvas, sx, 0, sw, h, 0, 0, sw, h);
          keyOutWhiteLava(fCtx, fc.width, fc.height);
          return cropToVisible(fc, 3);
        });
        cachedLavaFrames = frames;
        resolve(frames);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = LAVA_JUTSU_SHEET_SRC;
  });

  return inflightLavaFrames;
}

export function useLavaJutsuFrames(): string[] | null {
  const [frames, setFrames] = useState<string[] | null>(cachedLavaFrames);
  useEffect(() => {
    let active = true;
    loadLavaJutsuFrames().then((res) => {
      if (active && res) setFrames(res);
    });
    return () => {
      active = false;
    };
  }, []);
  return frames;
}

interface LavaJutsuVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  mini?: boolean;
}

/** Transient 4-frame sprite-sheet animation for Yoton: Torrente di Lava (Cono 4m). */
export function LavaJutsuVfxLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
  mini = false,
}: LavaJutsuVfxLayerProps) {
  const frames = useLavaJutsuFrames();
  const lavaItems = items.filter((v) => v.kind === 'lava_torrent');
  if (!frames || lavaItems.length === 0) return null;

  // Keep 1 main cast/flight (F0/F1) from caster's mouth, duplicate compact F2/F3 impacts across hit targets (max 4)
  const primary = lavaItems[0];
  const seenTargets = new Set<string>();
  const uniqueTargets = lavaItems.filter((fx) => {
    const k = `${fx.to.x},${fx.to.y}`;
    if (seenTargets.has(k) || seenTargets.size >= 4) return false;
    seenTargets.add(k);
    return true;
  });

  const rawX1 = isoX(primary.from.x, primary.from.y);
  const rawY1 = isoY(primary.from.x, primary.from.y);
  const px2 = isoX(primary.to.x, primary.to.y);
  const py2 = isoY(primary.to.x, primary.to.y);
  const flipX = px2 < rawX1 - 4 ? -1 : 1;
  const mouthX = rawX1 + flipX * (mini ? 8 : 12);
  const mouthY = rawY1 - (mini ? 40 : 52);
  const dx = px2 - mouthX;
  const dy = py2 - (mini ? 10 : 14) - mouthY;
  const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const projAngle = dx < -4 ? (rawAngle > 0 ? rawAngle - 180 : rawAngle + 180) : rawAngle;
  const pct = (x: number, y: number) => ({
    left: `${(x / viewW) * 100}%`,
    top: `${(y / viewH) * 100}%`,
  });
  const flyStyle = {
    ...pct(mouthX, mouthY),
    '--wd-dx': `${(dx / viewW) * 100}cqw`,
    '--wd-dy': `${(dy / viewH) * 100}cqh`,
    '--wd-rot': `${Math.max(-72, Math.min(72, projAngle - 34 * flipX))}deg`,
    '--wall-flip': `${flipX}`,
  } as CSSProperties;

  const impactPoints =
    mini
      ? [{ x: px2, y: py2, scale: 1 }]
      : uniqueTargets.length > 1
      ? uniqueTargets.map((t) => ({ x: isoX(t.to.x, t.to.y), y: isoY(t.to.x, t.to.y), scale: 1 }))
      : getCompactClusterOffsets(3, 50, 24).map((o) => ({ x: px2 + o.ox, y: py2 + o.oy, scale: o.scale }));

  return (
    <div className="absolute inset-0 z-[5] pointer-events-none overflow-hidden [container-type:size]">
      <div key={primary.id} className="absolute inset-0">
        {/* Frame 0: Molten lava orb condensing at caster mouth */}
        <img
          src={frames[0]}
          alt=""
          aria-hidden="true"
          style={pct(mouthX, mouthY)}
          className={`absolute h-auto select-none lvfx-0 drop-shadow-[0_0_10px_rgba(249,115,22,0.8)] ${mini ? 'w-[14%]' : 'w-[5.8%] max-w-[60px] min-w-[36px]'}`}
        />
        {/* Frame 1: Blazing molten torrent flying down into the target cone */}
        <img
          src={frames[1]}
          alt=""
          aria-hidden="true"
          style={flyStyle}
          className={`absolute h-auto select-none lvfx-1 drop-shadow-[0_0_12px_rgba(234,88,12,0.82)] ${mini ? 'w-[24%]' : 'w-[10.8%] max-w-[112px] min-w-[64px]'}`}
        />
        {/* Frame 2 & 3: Compact duplicated molten splashes and cooling volcanic crust */}
        {impactPoints.map((pt, idx) => (
          <div key={idx} className="absolute inset-0">
            <img
              src={frames[2]}
              alt=""
              aria-hidden="true"
              style={{
                ...pct(pt.x, pt.y + (mini ? 4 : 6)),
                width: mini ? undefined : `${11.8 * pt.scale}%`,
                maxWidth: mini ? undefined : `${Math.round(122 * pt.scale)}px`,
              }}
              className={`absolute h-auto select-none lvfx-2 drop-shadow-[0_0_14px_rgba(249,115,22,0.72)] ${mini ? 'w-[30%]' : 'min-w-[68px]'}`}
            />
            <img
              src={frames[3]}
              alt=""
              aria-hidden="true"
              style={{
                ...pct(pt.x, pt.y + (mini ? 5 : 8)),
                width: mini ? undefined : `${11.4 * pt.scale}%`,
                maxWidth: mini ? undefined : `${Math.round(118 * pt.scale)}px`,
              }}
              className={`absolute h-auto select-none lvfx-3 ${mini ? 'w-[29%]' : 'min-w-[66px]'}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
