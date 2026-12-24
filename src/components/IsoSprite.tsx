import { useEffect, useState } from 'react';
import { ENEMY_ROLE_SPRITES, getEnemySpriteConfig, getPlayerSpriteConfig } from '../game/assets';
import type { Enemy, Player, SpritePose } from '../game/types';

// Global cache of edge-flood-filled transparent PNG data URLs
const transparentCache = new Map<string, string>();
const inflightCache = new Map<string, Promise<string>>();

function removeWhiteBackdrop(src: string): Promise<string> {
  if (transparentCache.has(src)) return Promise.resolve(transparentCache.get(src)!);
  if (inflightCache.has(src)) return inflightCache.get(src)!;

  const task = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        // Downscale oversized images slightly for ultra-fast keying & crisp display
        const maxSide = 512;
        const scale = Math.max(w, h) > maxSide ? maxSide / Math.max(w, h) : 1;
        const cw = Math.max(1, Math.round(w * scale));
        const ch = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, cw, ch);
        const imageData = ctx.getImageData(0, 0, cw, ch);
        const d = imageData.data;
        const visited = new Uint8Array(cw * ch);
        const stack: number[] = [];

        const isNearWhite = (idx: number) => {
          const p = idx * 4;
          const r = d[p];
          const g = d[p + 1];
          const b = d[p + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          // Background white / very faint compression fringe
          return min >= 224 && max - min <= 22;
        };

        const pushIfWhite = (x: number, y: number) => {
          if (x < 0 || y < 0 || x >= cw || y >= ch) return;
          const idx = y * cw + x;
          if (visited[idx]) return;
          if (isNearWhite(idx)) {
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

        // Edge-connected flood-fill so internal whites (eyes, bandages, mask) stay crisp!
        while (stack.length > 0) {
          const idx = stack.pop()!;
          const p = idx * 4;
          d[p + 3] = 0;
          const x = idx % cw;
          const y = (idx - x) / cw;
          pushIfWhite(x + 1, y);
          pushIfWhite(x - 1, y);
          pushIfWhite(x, y + 1);
          pushIfWhite(x, y - 1);
        }

        // Soft 1px alpha feather on outline-adjacent pixels to erase JPEG white halo
        for (let y = 1; y < ch - 1; y++) {
          for (let x = 1; x < cw - 1; x++) {
            const idx = y * cw + x;
            if (visited[idx]) continue;
            const p = idx * 4;
            const r = d[p];
            const g = d[p + 1];
            const b = d[p + 2];
            const min = Math.min(r, g, b);
            if (min < 195) continue;
            const touchesBg =
              visited[idx - 1] || visited[idx + 1] || visited[idx - cw] || visited[idx + cw];
            if (touchesBg) {
              d[p + 3] = Math.round(d[p + 3] * 0.25);
            }
          }
        }

        // Auto-crop tightly to visible bounding box so feet sit cleanly on the tile!
        let minX = cw;
        let minY = ch;
        let maxX = 0;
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

        ctx.putImageData(imageData, 0, 0);

        let resultUrl: string;
        if (maxX > minX && maxY > minY) {
          const pad = 4;
          const sx = Math.max(0, minX - pad);
          const sy = Math.max(0, minY - pad);
          const sw = Math.min(cw - sx, maxX - minX + 1 + pad * 2);
          const sh = Math.min(ch - sy, maxY - minY + 1 + pad * 2);
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = sw;
          cropCanvas.height = sh;
          const cropCtx = cropCanvas.getContext('2d');
          if (cropCtx) {
            cropCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            resultUrl = cropCanvas.toDataURL('image/png');
          } else {
            resultUrl = canvas.toDataURL('image/png');
          }
        } else {
          resultUrl = canvas.toDataURL('image/png');
        }

        transparentCache.set(src, resultUrl);
        resolve(resultUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });

  inflightCache.set(src, task);
  return task;
}

function useTransparentSprite(src: string): string {
  const [url, setUrl] = useState<string>(() => transparentCache.get(src) || src);

  useEffect(() => {
    let active = true;
    if (transparentCache.has(src)) {
      setUrl(transparentCache.get(src)!);
      return;
    }
    removeWhiteBackdrop(src).then((res) => {
      if (active) setUrl(res);
    });
    return () => {
      active = false;
    };
  }, [src]);

  return url;
}

const walkSheetCache = new Map<string, string[]>();
const walkInflightCache = new Map<string, Promise<string[]>>();

function extractWalkFrames(src: string): Promise<string[]> {
  if (walkSheetCache.has(src)) return Promise.resolve(walkSheetCache.get(src)!);
  if (walkInflightCache.has(src)) return walkInflightCache.get(src)!;

  const task = new Promise<string[]>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const scale = w > 1024 ? 1024 / w : 1;
        const cw = Math.max(4, Math.round(w * scale));
        const ch = Math.max(4, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve([]);
          return;
        }
        ctx.drawImage(img, 0, 0, cw, ch);
        const imageData = ctx.getImageData(0, 0, cw, ch);
        const d = imageData.data;

        // Detect 4 horizontal non-white frame segments dynamically
        const colInk = new Uint16Array(cw);
        for (let x = 0; x < cw; x++) {
          let count = 0;
          for (let y = 0; y < ch; y++) {
            const p = (y * cw + x) * 4;
            const r = d[p];
            const g = d[p + 1];
            const b = d[p + 2];
            if (Math.min(r, g, b) < 232 || Math.max(r, g, b) - Math.min(r, g, b) > 18) {
              count++;
            }
          }
          colInk[x] = count;
        }

        const segs: Array<{ sx: number; ex: number }> = [];
        let inSeg = false;
        let segStart = 0;
        for (let x = 0; x < cw; x++) {
          if (colInk[x] > 2 && !inSeg) {
            inSeg = true;
            segStart = x;
          } else if (colInk[x] <= 2 && inSeg) {
            if (x - segStart > cw * 0.08) segs.push({ sx: segStart, ex: x - 1 });
            inSeg = false;
          }
        }
        if (inSeg && cw - segStart > cw * 0.08) segs.push({ sx: segStart, ex: cw - 1 });

        const finalSegs =
          segs.length === 4
            ? segs.map((s) => ({ sx: Math.max(0, s.sx - 4), ex: Math.min(cw - 1, s.ex + 4) }))
            : [0, 1, 2, 3].map((i) => ({
                sx: Math.floor((cw * i) / 4),
                ex: Math.floor((cw * (i + 1)) / 4) - 1,
              }));

        // Key out white backdrop across each frame and track shared baseline maxY
        const processed = finalSegs.map(({ sx, ex }) => {
          const fw = Math.max(1, ex - sx + 1);
          const fCanvas = document.createElement('canvas');
          fCanvas.width = fw;
          fCanvas.height = ch;
          const fCtx = fCanvas.getContext('2d')!;
          fCtx.drawImage(canvas, sx, 0, fw, ch, 0, 0, fw, ch);
          const fImg = fCtx.getImageData(0, 0, fw, ch);
          const fd = fImg.data;
          const visited = new Uint8Array(fw * ch);
          const stack: number[] = [];

          const isNearWhite = (idx: number) => {
            const p = idx * 4;
            const r = fd[p];
            const g = fd[p + 1];
            const b = fd[p + 2];
            return Math.min(r, g, b) >= 226 && Math.max(r, g, b) - Math.min(r, g, b) <= 22;
          };
          const push = (x: number, y: number) => {
            if (x < 0 || y < 0 || x >= fw || y >= ch) return;
            const idx = y * fw + x;
            if (visited[idx] || !isNearWhite(idx)) return;
            visited[idx] = 1;
            stack.push(idx);
          };

          for (let x = 0; x < fw; x++) {
            push(x, 0);
            push(x, ch - 1);
          }
          for (let y = 0; y < ch; y++) {
            push(0, y);
            push(fw - 1, y);
          }
          while (stack.length > 0) {
            const idx = stack.pop()!;
            fd[idx * 4 + 3] = 0;
            const x = idx % fw;
            const y = (idx - x) / fw;
            push(x + 1, y);
            push(x - 1, y);
            push(x, y + 1);
            push(x, y - 1);
          }
          for (let y = 1; y < ch - 1; y++) {
            for (let x = 1; x < fw - 1; x++) {
              const idx = y * fw + x;
              if (visited[idx]) continue;
              const p = idx * 4;
              if (Math.min(fd[p], fd[p + 1], fd[p + 2]) < 195) continue;
              if (visited[idx - 1] || visited[idx + 1] || visited[idx - fw] || visited[idx + fw]) {
                fd[p + 3] = Math.round(fd[p + 3] * 0.25);
              }
            }
          }
          fCtx.putImageData(fImg, 0, 0);

          let minX = fw;
          let maxX = 0;
          let minY = ch;
          let maxY = 0;
          for (let y = 0; y < ch; y++) {
            for (let x = 0; x < fw; x++) {
              if (fd[(y * fw + x) * 4 + 3] > 20) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          return { fCanvas, minX, maxX, minY, maxY };
        });

        const sharedMinY = Math.max(0, Math.min(...processed.map((p) => p.minY)) - 4);
        const sharedMaxY = Math.min(ch - 1, Math.max(...processed.map((p) => p.maxY)) + 4);
        const sharedH = Math.max(1, sharedMaxY - sharedMinY + 1);
        const maxFrameW = Math.max(...processed.map((p) => Math.max(1, p.maxX - p.minX + 1))) + 8;

        const urls = processed.map(({ fCanvas, minX, maxX }) => {
          const out = document.createElement('canvas');
          out.width = maxFrameW;
          out.height = sharedH;
          const oCtx = out.getContext('2d')!;
          const cwFrame = Math.max(1, maxX - minX + 1);
          const dx = Math.floor((maxFrameW - cwFrame) / 2);
          oCtx.drawImage(fCanvas, minX, sharedMinY, cwFrame, sharedH, dx, 0, cwFrame, sharedH);
          return out.toDataURL('image/png');
        });

        walkSheetCache.set(src, urls);
        resolve(urls);
      } catch {
        resolve([]);
      }
    };
    img.onerror = () => resolve([]);
    img.src = src;
  });

  walkInflightCache.set(src, task);
  return task;
}

function useWalkFrames(src: string): string[] | null {
  const [frames, setFrames] = useState<string[] | null>(() => walkSheetCache.get(src) || null);

  useEffect(() => {
    let active = true;
    if (walkSheetCache.has(src)) {
      setFrames(walkSheetCache.get(src)!);
      return;
    }
    extractWalkFrames(src).then((res) => {
      if (active && res.length === 4) setFrames(res);
    });
    return () => {
      active = false;
    };
  }, [src]);

  return frames;
}

const VILLAGE_ACCENT: Record<string, string> = {
  'Foglia (Konoha)': '#16a34a',
  'Sabbia (Suna)': '#d97706',
  'Nebbia (Kiri)': '#0284c7',
  'Nuvola (Kumo)': '#eab308',
  'Roccia (Iwa)': '#b45309',
  'Pioggia (Ame)': '#6366f1',
  'Suono (Oto)': '#9333ea',
  'Cascata (Taki)': '#0d9488',
  'Erba (Kusa)': '#65a30d',
};

const ROLE_COLOR: Record<Enemy['role'], string> = {
  Taijutser: '#dc2626',
  Ninjutser: '#0284c7',
  Genjutser: '#9333ea',
  Ibrido: '#d97706',
};

function poseClassName(pose: SpritePose, variant: 'player' | 'enemy'): string {
  if (pose === 'walk') return variant === 'player' ? 'sprite-walk-hop' : 'sprite-enemy-walk';
  if (pose === 'attack') return 'sprite-attack-lunge';
  if (pose === 'cast') return 'sprite-cast-aura';
  if (pose === 'hurt') return 'sprite-hurt-recoil';
  return 'sprite-idle-breathe';
}

interface PlayerIsoSpriteProps {
  player: Player;
  pose: SpritePose;
  facing: 'left' | 'right';
  hasAura?: boolean;
  isActiveTurn?: boolean;
  hideName?: boolean;
  sizeClass?: string;
}

export function PlayerIsoSprite({
  player,
  pose,
  facing,
  hasAura = false,
  isActiveTurn = false,
  hideName = false,
  sizeClass = 'w-[74px] h-[94px]',
}: PlayerIsoSpriteProps) {
  const baked = player.look.bakedSprites;
  const cfg = getPlayerSpriteConfig(player.look.outfitStyle);
  const legacyIdleUrl = useTransparentSprite(cfg.src);
  const legacyWalkFrames = useWalkFrames(cfg.walkSrc);
  const [walkIdx, setWalkIdx] = useState(0);

  // Native Front-Left (0) and Front-Right (1) from baked modular sprites (no flip needed!)
  const dirIdx: 0 | 1 = facing === 'left' ? 0 : 1;
  const bakedIdleUrl = baked?.idle?.[dirIdx];
  const bakedRunFrames = baked?.run?.[dirIdx];
  const hasBakedRun = Boolean(bakedRunFrames && bakedRunFrames[0] && bakedRunFrames[1]);
  const activeRunList = hasBakedRun ? bakedRunFrames : legacyWalkFrames;

  useEffect(() => {
    if (pose !== 'walk' || !activeRunList || activeRunList.length === 0) {
      setWalkIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setWalkIdx((prev) => (prev + 1) % activeRunList.length);
    }, hasBakedRun ? 140 : 110);
    return () => window.clearInterval(timer);
  }, [pose, activeRunList, hasBakedRun]);

  const displayedUrl =
    pose === 'walk' && activeRunList && activeRunList.length > 0
      ? activeRunList[walkIdx % activeRunList.length]
      : bakedIdleUrl || legacyIdleUrl;
  const accent = VILLAGE_ACCENT[player.village] || '#2563eb';
  const usingBaked = Boolean(bakedIdleUrl || hasBakedRun);
  const flip = usingBaked ? 'scaleX(1)' : facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)';

  return (
    <div className="relative flex flex-col items-center select-none pointer-events-none">
      {/* Ground turn ring + soft contact shadow */}
      <div className="absolute bottom-[2px] left-1/2 -translate-x-1/2 flex items-center justify-center">
        {isActiveTurn && (
          <div
            className="absolute w-14 h-7 rounded-full border-2 border-amber-300 bg-amber-300/20 shadow-[0_0_16px_rgba(253,224,71,0.75)] sprite-turn-ring"
          />
        )}
        {hasAura && (
          <div className="absolute w-14 h-7 rounded-full border border-sky-300 bg-sky-400/25 shadow-[0_0_18px_rgba(56,189,248,0.8)] sprite-turn-ring" />
        )}
        <div
          className="w-11 h-4 rounded-full bg-black/45 blur-[1.5px]"
          style={{ borderBottom: `2px solid ${accent}` }}
        />
      </div>

      {/* Dust puffs when hopping/walking */}
      {pose === 'walk' && (
        <div
          className="absolute bottom-1 left-1/2 flex gap-1.5"
          style={{ transform: facing === 'left' ? 'translateX(6px)' : 'translateX(-20px)' }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#f5efe2]/85 sprite-dust" />
          <span className="w-2 h-2 rounded-full bg-[#e6dac3]/80 sprite-dust" style={{ animationDelay: '0.12s' }} />
        </div>
      )}

      {/* Cast energy swirl */}
      {pose === 'cast' && (
        <div className="absolute inset-0 -top-2 flex items-center justify-center">
          <div className="w-16 h-16 rounded-full border-2 border-sky-300/80 bg-sky-400/20 blur-[1px] animate-ping" />
        </div>
      )}

      {/* Isometric 3/4 shinobi sprite with real 4-frame walking cycle */}
      <div className={`relative ${poseClassName(pose, 'player')}`}>
        <div style={{ transform: flip }}>
          <img
            src={displayedUrl}
            alt={player.name}
            draggable={false}
            referrerPolicy="no-referrer"
            style={{ filter: !usingBaked && cfg.filter !== 'none' ? cfg.filter : undefined }}
            className={`${sizeClass} object-contain object-bottom drop-shadow-[0_3px_4px_rgba(0,0,0,0.48)]`}
          />
        </div>
      </div>

      {/* Subtle player label above head */}
      {!hideName && (
        <div
          className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] font-bold px-1.5 py-0.2 rounded bg-sky-950/85 text-sky-100 border border-sky-300/50 shadow"
        >
          {player.name}
        </div>
      )}
    </div>
  );
}

interface EnemyIsoSpriteProps {
  enemy: Enemy;
  selected: boolean;
  statuses: string[];
  pose: SpritePose;
  facing: 'left' | 'right';
  isActiveTurn?: boolean;
}

export function EnemyIsoSprite({
  enemy,
  selected,
  statuses,
  pose,
  facing,
  isActiveTurn = false,
}: EnemyIsoSpriteProps) {
  const cfg = getEnemySpriteConfig(enemy);
  const spriteUrl = useTransparentSprite(cfg.src);
  const roleColor = ROLE_COLOR[enemy.role] || '#dc2626';
  const hpPct = Math.max(0, Math.min(100, Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100)));
  // Our generated enemy sprites face right by default
  const flip = facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)';

  return (
    <div className="relative flex flex-col items-center select-none pointer-events-none">
      {/* Ground target/turn ring + contact shadow */}
      <div className="absolute bottom-[2px] left-1/2 -translate-x-1/2 flex items-center justify-center">
        {(isActiveTurn || selected) && (
          <div
            className={`absolute w-14 h-7 rounded-full border-2 sprite-turn-ring ${
              isActiveTurn
                ? 'border-amber-300 bg-amber-400/25 shadow-[0_0_16px_rgba(253,224,71,0.8)]'
                : 'border-red-400 bg-red-500/20 shadow-[0_0_12px_rgba(248,113,113,0.65)]'
            }`}
          />
        )}
        <div
          className="w-11 h-4 rounded-full bg-black/50 blur-[1.5px]"
          style={{ borderBottom: `2.5px solid ${cfg.accent}` }}
        />
      </div>

      {/* Walk dust puffs */}
      {pose === 'walk' && (
        <div
          className="absolute bottom-1 left-1/2 flex gap-1.5"
          style={{ transform: facing === 'left' ? 'translateX(8px)' : 'translateX(-22px)' }}
        >
          <span className="w-3 h-3 rounded-full bg-[#f5efe2]/85 sprite-dust" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#e6dac3]/80 sprite-dust" style={{ animationDelay: '0.1s' }} />
          <span className="w-2 h-2 rounded-full bg-[#f5efe2]/70 sprite-dust" style={{ animationDelay: '0.2s' }} />
        </div>
      )}

      {/* Cast glow */}
      {pose === 'cast' && (
        <div className="absolute inset-0 -top-2 flex items-center justify-center">
          <div
            className="w-16 h-16 rounded-full border-2 blur-[1px] animate-ping"
            style={{ borderColor: roleColor, backgroundColor: `${roleColor}33` }}
          />
        </div>
      )}

      {/* Overhead HP bar + active status abbreviations */}
      <div className="absolute -top-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 z-10">
        {statuses.length > 0 && (
          <div className="flex gap-0.5">
            {statuses.slice(0, 3).map((st, idx) => (
              <span
                key={`${st}-${idx}`}
                className="text-[8px] font-black px-1 rounded bg-fuchsia-950/95 text-fuchsia-200 border border-fuchsia-400/70"
              >
                {st}
              </span>
            ))}
          </div>
        )}
        <div className="w-12 h-1.5 rounded-full bg-black/85 border border-stone-500/80 overflow-hidden shadow">
          <div
            className="h-full transition-[width] duration-300"
            style={{
              width: `${hpPct}%`,
              backgroundColor: hpPct > 50 ? '#ef4444' : hpPct > 25 ? '#f97316' : '#dc2626',
            }}
          />
        </div>
      </div>

      {/* Dofus/Wakfu-style raster enemy sprite varied by specialization & element */}
      <div className={`relative ${poseClassName(pose, 'enemy')}`}>
        <div style={{ transform: `${flip} scale(${cfg.scale})`, transformOrigin: 'bottom center' }}>
          <img
            src={spriteUrl}
            alt={enemy.name}
            draggable={false}
            referrerPolicy="no-referrer"
            style={{ filter: cfg.filter !== 'none' ? cfg.filter : undefined }}
            className="w-[74px] h-[94px] object-contain object-bottom drop-shadow-[0_3px_4px_rgba(0,0,0,0.52)]"
          />
        </div>
      </div>
    </div>
  );
}

/** Crisp cropped isometric portrait matching the arena sprite for the Turn Order Timeline. */
export function PlayerPortraitIcon({ player, size = 34 }: { player: Player; size?: number }) {
  const bakedIdle = player.look.bakedSprites?.idle?.[0];
  const cfg = getPlayerSpriteConfig(player.look.outfitStyle);
  const legacyUrl = useTransparentSprite(cfg.src);
  return (
    <img
      src={bakedIdle || legacyUrl}
      alt={player.name}
      referrerPolicy="no-referrer"
      style={{
        width: size,
        height: size,
        filter: !bakedIdle && cfg.filter !== 'none' ? cfg.filter : undefined,
      }}
      className="object-cover object-top rounded-sm pointer-events-none select-none"
    />
  );
}

export function EnemyPortraitIcon({
  role,
  element,
  size = 34,
}: {
  role: Enemy['role'];
  element?: string;
  size?: number;
}) {
  const cfg = element
    ? getEnemySpriteConfig({ role, element })
    : { src: ENEMY_ROLE_SPRITES[role] || ENEMY_ROLE_SPRITES.Ibrido, filter: 'none' };
  const spriteUrl = useTransparentSprite(cfg.src);
  return (
    <img
      src={spriteUrl}
      alt={role}
      referrerPolicy="no-referrer"
      style={{
        width: size,
        height: size,
        filter: cfg.filter !== 'none' ? cfg.filter : undefined,
      }}
      className="object-cover object-top rounded-sm pointer-events-none select-none"
    />
  );
}
