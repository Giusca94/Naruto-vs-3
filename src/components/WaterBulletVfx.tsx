import { useEffect, useState, type CSSProperties } from 'react';
import type { CombatVfx } from '../game/types';

const SHEET_SRC = '/assets/aistudio/image_9488fac9.png';

// Exact verified bounding boxes with safe padding inside public/assets/aistudio/image_9488fac9.png (1344x756)
const FRAME_RECTS = [
  { x: 68, y: 268, w: 226, h: 244 }, // 0: swirling charge orb
  { x: 340, y: 292, w: 296, h: 180 }, // 1: flying water bullet (native tilt +19.8 deg)
  { x: 668, y: 268, w: 326, h: 250 }, // 2: impact crown splash
  { x: 1012, y: 288, w: 298, h: 222 }, // 3: dissipating ground ripples
] as const;

const BULLET_NATIVE_ANGLE_DEG = 19.8;

let cachedFrames: string[] | null = null;
let inflightFrames: Promise<string[]> | null = null;

function keyOutWhiteFrame(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
  const imageData = ctx.getImageData(0, 0, cw, ch);
  const d = imageData.data;
  const visited = new Uint8Array(cw * ch);
  const stack: number[] = [];

  const isBgWhite = (idx: number) => {
    const p = idx * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= 235 && max - min <= 15;
  };

  const pushIfWhite = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= cw || y >= ch) return;
    const idx = y * cw + x;
    if (visited[idx]) return;
    if (isBgWhite(idx)) {
      visited[idx] = 1;
      stack.push(idx);
    }
  };

  for (let x = 0; x < cw; x++) {
    pushIfWhite(x, 0);
    pushIfWhite(x, ch - 1);
  }
  for (let y = 0; y < ch; y++) {
    pushIfWhite(0, y);
    pushIfWhite(cw - 1, y);
  }

  // Edge-connected flood fill clears exterior white while protecting cyan foam highlights
  while (stack.length > 0) {
    const idx = stack.pop()!;
    d[idx * 4 + 3] = 0;
    const x = idx % cw;
    const y = (idx - x) / cw;
    pushIfWhite(x + 1, y);
    pushIfWhite(x - 1, y);
    pushIfWhite(x, y + 1);
    pushIfWhite(x, y - 1);
  }

  // Clear tiny trapped pure-white gaps inside splash arcs & rings without touching pale cyan highlights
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

  // Soft 1px feather on outline pixels bordering transparent background to eliminate white fringes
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

export function loadWaterBulletFrames(): Promise<string[]> {
  if (cachedFrames) return Promise.resolve(cachedFrames);
  if (inflightFrames) return inflightFrames;

  inflightFrames = new Promise<string[]>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const urls = FRAME_RECTS.map((rect) => {
          const canvas = document.createElement('canvas');
          canvas.width = rect.w;
          canvas.height = rect.h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
          keyOutWhiteFrame(ctx, rect.w, rect.h);
          return canvas.toDataURL('image/png');
        });
        cachedFrames = urls;
        resolve(urls);
      } catch {
        resolve([]);
      }
    };
    img.onerror = () => resolve([]);
    img.src = SHEET_SRC;
  });

  return inflightFrames;
}

interface WaterBulletVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  mini?: boolean;
}

export function WaterBulletVfxLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
  mini = false,
}: WaterBulletVfxLayerProps) {
  const [frames, setFrames] = useState<string[] | null>(cachedFrames);

  useEffect(() => {
    let active = true;
    loadWaterBulletFrames().then((urls) => {
      if (active && urls.length === 4) setFrames(urls);
    });
    return () => {
      active = false;
    };
  }, []);

  const bullets = items.filter((v) => v.kind === 'water_bullet');
  if (!frames || bullets.length === 0) return null;

  return (
    <div className="absolute inset-0 z-[5] pointer-events-none overflow-hidden">
      {bullets.map((fx) => {
        const rawX1 = isoX(fx.from.x, fx.from.y);
        const rawY1 = isoY(fx.from.x, fx.from.y);
        const x2 = isoX(fx.to.x, fx.to.y);
        const rawFlipX = x2 < rawX1 - 4 ? -1 : 1;
        const x1 = rawX1 + rawFlipX * (mini ? 8 : 12);
        const y1 = rawY1 - (mini ? 40 : 52);
        const y2 = isoY(fx.to.x, fx.to.y) - (mini ? 24 : 32);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const rawAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
        const adjustedAngleDeg = rawAngleDeg - BULLET_NATIVE_ANGLE_DEG;
        const flipY = rawFlipX;
        const finalRot = dx < -4 ? rawAngleDeg + BULLET_NATIVE_ANGLE_DEG : adjustedAngleDeg;

        const fromLeft = `${(x1 / viewW) * 100}%`;
        const fromTop = `${(y1 / viewH) * 100}%`;
        const toGroundY = isoY(fx.to.x, fx.to.y);
        const toLeft = `${(x2 / viewW) * 100}%`;
        const toSplashTop = `${((toGroundY + (mini ? 2 : 3)) / viewH) * 100}%`;
        const toRippleTop = `${((toGroundY + (mini ? 5 : 10)) / viewH) * 100}%`;

        const dxPct = ((x2 - x1) / viewW) * 100;
        const dyPct = ((y2 - y1) / viewH) * 100;
        const flyStyle = {
          left: fromLeft,
          top: fromTop,
          '--wb-dx': `${dxPct}cqw`,
          '--wb-dy': `${dyPct}cqh`,
          '--wb-rot': `${finalRot}deg`,
          '--wb-flipy': `${flipY}`,
        } as CSSProperties;

        return (
          <div key={fx.id} className="absolute inset-0 [container-type:size]">
            {/* Phase 1: Swirling water orb charging at caster mouth */}
            <img
              src={frames[0]}
              alt=""
              aria-hidden="true"
              className={`absolute h-auto select-none water-vfx-charge drop-shadow-[0_0_6px_rgba(56,189,248,0.6)] ${
                mini ? 'w-[10%]' : 'w-[3.8%] max-w-[42px] min-w-[26px]'
              }`}
              style={{ left: fromLeft, top: fromTop }}
            />

            {/* Phase 2: High-pressure water bullet flying from caster to target */}
            <img
              src={frames[1]}
              alt=""
              aria-hidden="true"
              className={`absolute h-auto select-none water-vfx-fly drop-shadow-[0_0_8px_rgba(14,165,233,0.7)] ${
                mini ? 'w-[13%]' : 'w-[4.8%] max-w-[52px] min-w-[32px]'
              }`}
              style={flyStyle}
            />

            {/* Phase 3: Crown splash erupting directly from the ground at enemy feet */}
            <img
              src={frames[2]}
              alt=""
              aria-hidden="true"
              className={`absolute h-auto select-none water-vfx-splash drop-shadow-[0_0_8px_rgba(125,211,252,0.75)] ${
                mini ? 'w-[17%]' : 'w-[6.0%] max-w-[64px] min-w-[38px]'
              }`}
              style={{ left: toLeft, top: toSplashTop }}
            />

            {/* Phase 4: Dissipating water splash & ripples grounded squarely at enemy feet */}
            <img
              src={frames[3]}
              alt=""
              aria-hidden="true"
              className={`absolute h-auto select-none water-vfx-ripple ${
                mini ? 'w-[19%]' : 'w-[6.8%] max-w-[72px] min-w-[42px]'
              }`}
              style={{ left: toLeft, top: toRippleTop }}
            />
          </div>
        );
      })}
    </div>
  );
}
