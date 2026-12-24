import { useEffect, useState } from 'react';
import type { CombatVfx, GridPos, PersistentVfx } from '../game/types';
import { alignRowCanvasesToSharedBox, getCompactClusterOffsets } from './vfxSeq';

export const GENJUTSU_SHEET_SRC = '/assets/aistudio/download_e7c8b0a7.jpg';

export interface GenjutsuFrames {
  kai: string[];      // Row 0: Liberazione (Kai)
  kokohi: string[];   // Row 1: Illusione del Falso Ambiente (Kokohi)
  jubaku: string[];   // Row 2: Prigione dell'Albero (Jubaku Satsu)
  nirvana: string[];  // Row 3: Tempio del Nirvana (Nehan Shōja)
  darkness: string[]; // Row 4: Prigione dell'Oscurità Infinita
}

let cachedGenSheet: GenjutsuFrames | null = null;
let inflightGenSheet: Promise<GenjutsuFrames | null> | null = null;

function keyOutWhiteGen(ctx: CanvasRenderingContext2D, cw: number, ch: number, clearInnerWhite: boolean) {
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

  // Clear hollow neutral pure-white interiors (inside Kai shatter ring, Kokohi vortex, Jubaku tree arch, Darkness dome)
  if (clearInnerWhite) {
    for (let i = 0; i < cw * ch; i++) {
      if (visited[i]) continue;
      const p = i * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (min >= 247 && max - min <= 5) {
        visited[i] = 1;
        d[p + 3] = 0;
      }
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

export function loadGenjutsuSheet(): Promise<GenjutsuFrames | null> {
  if (cachedGenSheet) return Promise.resolve(cachedGenSheet);
  if (inflightGenSheet) return inflightGenSheet;

  inflightGenSheet = new Promise<GenjutsuFrames | null>((resolve) => {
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

          // Protect delicate white feathers on Nirvana row (row 3) from inner-white clearing
          const clearInnerWhite = rowIdx !== 3;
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
            keyOutWhiteGen(fCtx, fc.width, fc.height, clearInnerWhite);
            return fc;
          });
          // Grounded arches/domes lock to bottom-center; rings/feathers lock to center
          const alignMode = rowIdx === 2 || rowIdx === 4 ? 'bottom-center' : 'center';
          return alignRowCanvasesToSharedBox(canvases, alignMode, 4);
        });

        const result: GenjutsuFrames = {
          kai: extractedRows[0],
          kokohi: extractedRows[1],
          jubaku: extractedRows[2],
          nirvana: extractedRows[3],
          darkness: extractedRows[4],
        };
        cachedGenSheet = result;
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = GENJUTSU_SHEET_SRC;
  });

  return inflightGenSheet;
}

export function useGenjutsuFrames(): GenjutsuFrames | null {
  const [sheet, setSheet] = useState<GenjutsuFrames | null>(cachedGenSheet);
  useEffect(() => {
    let active = true;
    loadGenjutsuSheet().then((res) => {
      if (active && res) setSheet(res);
    });
    return () => {
      active = false;
    };
  }, []);
  return sheet;
}

interface GenjutsuVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  mini?: boolean;
  side?: 'back' | 'front';
}

/** Transient 4-frame sprite-sheet animations for all 5 Genjutsu techniques. */
export function GenjutsuVfxLayer({
  items,
  isoX,
  isoY,
  viewW,
  viewH,
  mini = false,
  side,
}: GenjutsuVfxLayerProps) {
  const sheet = useGenjutsuFrames();
  const genItems = items.filter((v) =>
    v.kind === 'gen_kai' ||
    v.kind === 'gen_kokohi' ||
    v.kind === 'gen_jubaku' ||
    v.kind === 'gen_nirvana' ||
    v.kind === 'gen_darkness'
  );
  if (!sheet || genItems.length === 0) return null;

  const seenArea = new Set<string>();
  const renderList = genItems.filter((fx) => {
    if (fx.kind === 'gen_nirvana' || fx.kind === 'gen_darkness') {
      const key = `${fx.kind}:${fx.phase || 'cast'}`;
      if (seenArea.has(key)) return false;
      seenArea.add(key);
    }
    return true;
  });

  const dualCls = side === 'back' ? 'vfx-dual-back' : side === 'front' ? 'vfx-dual-front' : '';

  return (
    <div className={`absolute inset-0 pointer-events-none overflow-hidden ${side === 'back' ? 'z-[2]' : 'z-[5]'}`}>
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

        // 1. LIBERAZIONE (KAI) (Row 0) — FRONT
        if (fx.kind === 'gen_kai') {
          if (side === 'back') return null;
          const pos = pct(x1, y1 - (mini ? 22 : 28));
          const cls = mini ? 'w-[22%]' : 'w-[9.4%] max-w-[98px] min-w-[54px]';
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.kai[0]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none gnfx-kai-0 ${cls}`} />
              <img src={sheet.kai[1]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none gnfx-kai-1 drop-shadow-[0_0_10px_rgba(167,139,250,0.6)] ${cls}`} />
              <img src={sheet.kai[2]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none gnfx-kai-2 drop-shadow-[0_0_12px_rgba(196,181,253,0.68)] ${cls}`} />
              <img src={sheet.kai[3]} alt="" aria-hidden="true" style={pos} className={`absolute h-auto select-none gnfx-kai-3 ${cls}`} />
            </div>
          );
        }

        // 2. ILLUSIONE DEL FALSO AMBIENTE (KOKOHI) (Row 1) — DUAL LAYER
        if (fx.kind === 'gen_kokohi') {
          const bodyPos = pct(x2, y2 - (mini ? 12 : 14));
          const cls = `${mini ? 'w-[23%]' : 'w-[9.8%] max-w-[102px] min-w-[56px]'} ${dualCls}`;
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                <img src={sheet.kokohi[3]} alt="" aria-hidden="true" style={bodyPos} className={`absolute h-auto select-none vfx-end-body ${cls}`} />
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.kokohi[0]} alt="" aria-hidden="true" style={bodyPos} className={`absolute h-auto select-none gnfx-kokohi-0 ${cls}`} />
              <img src={sheet.kokohi[1]} alt="" aria-hidden="true" style={bodyPos} className={`absolute h-auto select-none gnfx-kokohi-1 ${cls}`} />
              <img src={sheet.kokohi[2]} alt="" aria-hidden="true" style={bodyPos} className={`absolute h-auto select-none gnfx-kokohi-2 drop-shadow-[0_0_10px_rgba(192,132,252,0.52)] ${cls}`} />
              {mini && (
                <img src={sheet.kokohi[3]} alt="" aria-hidden="true" style={bodyPos} className={`absolute h-auto select-none gnfx-kokohi-3 ${cls}`} />
              )}
            </div>
          );
        }

        // 3. PRIGIONE DELL'ALBERO (JUBAKU SATSU) (Row 2) — pixel-locked DUAL LAYER
        if (fx.kind === 'gen_jubaku') {
          const groundPos = pct(x2, y2 + (mini ? 4 : 6));
          const cls = `${mini ? 'w-[27%]' : 'w-[12.6%] max-w-[132px] min-w-[70px]'} ${dualCls}`;
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                <img src={sheet.jubaku[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none vfx-end-jubaku ${cls}`} />
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.jubaku[0]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none gnfx-jubaku-0 ${cls}`} />
              <img src={sheet.jubaku[1]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none gnfx-jubaku-1 ${cls}`} />
              <img src={sheet.jubaku[2]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none gnfx-jubaku-2 drop-shadow-[0_0_8px_rgba(192,132,252,0.45)] ${cls}`} />
              {mini && (
                <img src={sheet.jubaku[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none gnfx-jubaku-3 ${cls}`} />
              )}
            </div>
          );
        }

        // 4. TEMPIO DEL NIRVANA (NEHAN SHŌJA) (Row 3) — GROUND
        if (fx.kind === 'gen_nirvana') {
          if (side === 'front') return null;
          const patches = mini ? [{ ox: 0, oy: 0, scale: 1 }] : getCompactClusterOffsets(3, 62, 30);
          const cls = mini ? 'w-[30%]' : 'w-[13.5%] max-w-[140px] min-w-[78px]';
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                {patches.map((p, idx) => (
                  <img
                    key={idx}
                    src={sheet.nirvana[3]}
                    alt=""
                    aria-hidden="true"
                    style={{ ...pct(x2 + p.ox, y2 + 6 + p.oy), width: mini ? undefined : `${13.5 * p.scale}%`, maxWidth: mini ? undefined : `${Math.round(140 * p.scale)}px` }}
                    className={`absolute h-auto select-none vfx-end-nirvana ${mini ? cls : 'min-w-[68px]'}`}
                  />
                ))}
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              {patches.map((p, idx) => {
                const pos = pct(x2 + p.ox, y2 + (mini ? 4 : 6) + p.oy);
                const sizeStyle = mini ? pos : { ...pos, width: `${13.5 * p.scale}%`, maxWidth: `${Math.round(140 * p.scale)}px` };
                const sizeCls = mini ? cls : 'min-w-[68px]';
                return (
                  <div key={idx} className="absolute inset-0">
                    <img src={sheet.nirvana[0]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none gnfx-nirvana-0 ${sizeCls}`} />
                    <img src={sheet.nirvana[1]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none gnfx-nirvana-1 drop-shadow-[0_0_8px_rgba(226,232,240,0.55)] ${sizeCls}`} />
                    <img src={sheet.nirvana[2]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none gnfx-nirvana-2 ${sizeCls}`} />
                    {mini && (
                      <img src={sheet.nirvana[3]} alt="" aria-hidden="true" style={sizeStyle} className={`absolute h-auto select-none gnfx-nirvana-3 ${sizeCls}`} />
                    )}
                  </div>
                );
              })}
            </div>
          );
        }

        // 5. PRIGIONE DELL'OSCURITÀ INFINITA (Row 4) — MACRO-SPRITE DUAL LAYER
        if (fx.kind === 'gen_darkness') {
          const groundPos = pct(x2, y2 + (mini ? 4 : 8));
          const cls = `${mini ? 'w-[37%]' : 'w-[27.5%] max-w-[285px] min-w-[154px]'} ${dualCls}`;
          if (isEnd) {
            return (
              <div key={fx.id} className="absolute inset-0">
                <img src={sheet.darkness[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none vfx-end-dark ${cls}`} />
              </div>
            );
          }
          return (
            <div key={fx.id} className="absolute inset-0">
              <img src={sheet.darkness[0]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none gnfx-dark-0 ${cls}`} />
              <img src={sheet.darkness[1]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none gnfx-dark-1 ${cls}`} />
              <img src={sheet.darkness[2]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none gnfx-dark-2 drop-shadow-[0_0_14px_rgba(88,28,135,0.42)] ${cls}`} />
              {mini && (
                <img src={sheet.darkness[3]} alt="" aria-hidden="true" style={groundPos} className={`absolute h-auto select-none gnfx-dark-3 ${cls}`} />
              )}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

interface GenjutsuPersistentLayerProps {
  items: PersistentVfx[];
  enemyPosMap: Record<string, GridPos>;
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
  viewW: number;
  viewH: number;
  layer: 'ground' | 'front';
  side?: 'back' | 'front';
}

/**
 * Renders ongoing turn-duration Genjutsu effects pixel-matched to cast F2:
 * - layer='ground': Tempio del Nirvana (F2) & Prigione dell'Oscurità Infinita (F2)
 * - layer='front': Illusione del Falso Ambiente (F2) & Prigione dell'Albero (F2) — DUAL LAYER
 */
export function GenjutsuPersistentLayer({
  items,
  enemyPosMap,
  isoX,
  isoY,
  viewW,
  viewH,
  layer,
  side,
}: GenjutsuPersistentLayerProps) {
  const sheet = useGenjutsuFrames();
  if (!sheet || items.length === 0) return null;

  const filtered = items.filter((pv) =>
    layer === 'ground'
      ? pv.kind === 'gen_nirvana' || pv.kind === 'gen_darkness'
      : pv.kind === 'gen_kokohi' || pv.kind === 'gen_jubaku'
  );
  if (filtered.length === 0) return null;

  const pct = (x: number, y: number) => ({
    left: `${(x / viewW) * 100}%`,
    top: `${(y / viewH) * 100}%`,
  });

  const resolvePos = (pv: PersistentVfx): GridPos => {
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

        if (pv.kind === 'gen_nirvana') {
          if (pv.cells && pv.cells.length > 0) {
            return (
              <div key={pv.id} className="absolute inset-0">
                {pv.cells.map((c, idx) => (
                  <div
                    key={`${c.x},${c.y}`}
                    style={{
                      position: 'absolute',
                      ...pct(isoX(c.x, c.y), isoY(c.x, c.y) + 4),
                      transform: 'translate(-50%, -58%)',
                      width: '8.2%',
                      maxWidth: '86px',
                    }}
                    className="min-w-[46px]"
                  >
                    <img
                      src={sheet.nirvana[2]}
                      alt=""
                      aria-hidden="true"
                      style={{ animationDelay: `${idx * 75}ms` }}
                      className="w-full h-auto select-none opacity-42 vfx-persist-breathe"
                    />
                    {idx === 0 && (
                      <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-indigo-950/90 text-indigo-100 border border-indigo-300/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                        Nirvana · {turnsLabel}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            );
          }
          const patches = getCompactClusterOffsets(3, 62, 30);
          return (
            <div key={pv.id} className="absolute inset-0">
              {patches.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    position: 'absolute',
                    ...pct(ax + p.ox, ay + 6 + p.oy),
                    transform: 'translate(-50%, -58%)',
                    width: `${13.5 * p.scale}%`,
                    maxWidth: `${Math.round(140 * p.scale)}px`,
                  }}
                  className="min-w-[68px]"
                >
                  <img
                    src={sheet.nirvana[2]}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-auto select-none opacity-44 vfx-persist-breathe"
                  />
                  {idx === 0 && (
                    <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-indigo-950/90 text-indigo-100 border border-indigo-300/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                      Nirvana · {turnsLabel}
                    </span>
                  )}
                </div>
              ))}
            </div>
          );
        }

        if (pv.kind === 'gen_darkness') {
          return (
            <div
              key={pv.id}
              style={{
                position: 'absolute',
                ...pct(ax, ay + 8),
                transform: 'translate(-50%, -82%)',
              }}
              className="w-[27.5%] max-w-[285px] min-w-[154px]"
            >
              <img
                src={sheet.darkness[2]}
                alt=""
                aria-hidden="true"
                className="w-full h-auto select-none opacity-42 drop-shadow-[0_0_14px_rgba(88,28,135,0.42)] vfx-persist-breathe"
              />
              <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-3 px-1.5 py-0.5 rounded bg-purple-950/90 text-purple-100 border border-purple-300/60 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                Oscurità · {turnsLabel}
              </span>
            </div>
          );
        }

        if (pv.kind === 'gen_kokohi') {
          return (
            <div
              key={pv.id}
              style={{
                position: 'absolute',
                ...pct(ax, ay - 14),
                transform: 'translate(-50%, -52%)',
                zIndex: 23 + Math.round(unitPos.x + unitPos.y),
              }}
              className="w-[9.8%] max-w-[102px] min-w-[56px]"
            >
              <img
                src={sheet.kokohi[2]}
                alt=""
                aria-hidden="true"
                className={`w-full h-auto select-none opacity-48 drop-shadow-[0_0_8px_rgba(192,132,252,0.45)] vfx-persist-breathe ${dualCls}`}
              />
              {side !== 'back' && (
                <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-fuchsia-950/90 text-fuchsia-100 border border-fuchsia-300/70 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                  Kokohi · {turnsLabel}
                </span>
              )}
            </div>
          );
        }

        if (pv.kind === 'gen_jubaku') {
          return (
            <div
              key={pv.id}
              style={{
                position: 'absolute',
                ...pct(ax, ay + 6),
                transform: 'translate(-50%, -86%)',
                zIndex: 25 + Math.round(unitPos.x + unitPos.y),
              }}
              className="w-[12.6%] max-w-[132px] min-w-[70px]"
            >
              <img
                src={sheet.jubaku[2]}
                alt=""
                aria-hidden="true"
                className={`w-full h-auto select-none opacity-62 drop-shadow-[0_0_8px_rgba(192,132,252,0.45)] vfx-persist-breathe ${dualCls}`}
              />
              {side !== 'back' && (
                <span className="absolute left-1/2 -translate-x-1/2 top-full -mt-1 px-1.5 py-0.5 rounded bg-purple-950/90 text-purple-100 border border-purple-300/70 text-[9px] font-bold tabular-nums shadow whitespace-nowrap">
                  Albero · {turnsLabel}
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
