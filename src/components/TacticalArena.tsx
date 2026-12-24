import { useMemo, useRef, useState } from 'react';
import { Crosshair, Eye, Grid3x3, Move, RotateCcw } from 'lucide-react';
import { ARENA_BACKDROP_ASSET } from '../game/assets';
import {
  GRID_COLS,
  GRID_ROWS,
  findPath,
  getLosBlockingGlyphCells,
  getPlayerRemainingMoveM,
  getReachableCells,
  hasClearLineOfSight,
} from '../game/combatEngine';
import { STATUS_CATALOG } from '../game/items';
import {
  formatAreaLabel,
  getAreaCells,
  getAvailableJutsusForPlayer,
  getJutsuAreaSpec,
  getJutsuStats,
  getJutsuTacticalSpec,
  getJutsuVfxSpec,
  getVfxSpecByKind,
} from '../game/jutsus';
import {
  CELL_METERS,
  getDerivedStats,
  getEffectiveStats,
  getGridDistanceCells,
  getLiveCombatStats,
} from '../game/rules';
import type { ActiveGlyph, CombatState, CombatVfx, FloatingText, GridPos, Player, SpritePose } from '../game/types';
import { ActiveStatusBar } from './ActiveStatusBar';
import { CombatChatOverlay } from './CombatChatOverlay';
import { CombatVfxLayer } from './CombatVfxLayer';
import { WaterBulletVfxLayer } from './WaterBulletVfx';
import { WaterJutsuPersistentLayer, WaterJutsuVfxLayer } from './WaterJutsuVfx';
import { WindJutsuPersistentLayer, WindJutsuVfxLayer } from './WindJutsuVfx';
import { IceJutsuVfxLayer } from './IceJutsuVfx';
import { FireJutsuPersistentLayer, FireJutsuVfxLayer } from './FireJutsuVfx';
import { EarthJutsuPersistentLayer, EarthJutsuVfxLayer } from './EarthJutsuVfx';
import { LavaJutsuVfxLayer } from './LavaJutsuVfx';
import { GenjutsuPersistentLayer, GenjutsuVfxLayer } from './GenjutsuVfx';
import { EnemyIsoSprite, PlayerIsoSprite } from './IsoSprite';
import { TokenInspectCard } from './TokenInspectCard';

interface TacticalArenaProps {
  player: Player;
  combat: CombatState;
  activeTurnId: string;
  selectedTargetId: string | null;
  selectedActionId: string | null;
  tacticalMode: boolean;
  isAnimating: boolean;
  playerRenderPos: GridPos;
  playerPose: SpritePose;
  playerFacing: 'left' | 'right';
  enemyRenderPos: Record<string, GridPos>;
  enemyPoses: Record<string, SpritePose>;
  enemyFacings: Record<string, 'left' | 'right'>;
  activeVfx: CombatVfx[];
  popups: FloatingText[];
  onToggleTacticalMode: () => void;
  onMoveCell: (x: number, y: number) => void;
  onCastAtCell: (x: number, y: number) => void;
  onCancelTargeting: () => void;
  onSelectEnemy: (enemyId: string) => void;
}

const VIEW_W = 1040;
const VIEW_H = 585;
const HALF_W = 28;
const HALF_H = 15;
const ORIGIN_X = 436;
const ORIGIN_Y = 66;

function isoX(gx: number, gy: number): number {
  return ORIGIN_X + (gx - gy) * HALF_W;
}

function isoY(gx: number, gy: number): number {
  return ORIGIN_Y + (gx + gy) * HALF_H;
}

export function TacticalArena({
  player,
  combat,
  activeTurnId,
  selectedTargetId,
  selectedActionId,
  tacticalMode,
  isAnimating,
  playerRenderPos,
  playerPose,
  playerFacing,
  enemyRenderPos,
  enemyPoses,
  enemyFacings,
  activeVfx,
  popups,
  onToggleTacticalMode,
  onMoveCell,
  onCastAtCell,
  onCancelTargeting,
  onSelectEnemy,
}: TacticalArenaProps) {
  const [hoveredCell, setHoveredCell] = useState<GridPos | null>(null);
  const [chatHovered, setChatHovered] = useState(false);

  // Camera pan & zoom inside the fixed viewport (right-click drag pans inner stage)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [isPanning, setIsPanning] = useState(false);
  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, moved: false });
  const chatPanelRef = useRef<HTMLDivElement>(null);

  const clampPan = (nx: number, ny: number, z: number) => {
    const maxX = Math.round(240 + (z - 1) * 420);
    const maxY = Math.round(150 + (z - 1) * 260);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  };

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      e.preventDefault();
      panDragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        originX: pan.x,
        originY: pan.y,
        moved: false,
      };
      setIsPanning(true);
    }
  };

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    // 1. Right-click drag pan
    if (panDragRef.current.active) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        panDragRef.current.moved = true;
      }
      setPan(clampPan(panDragRef.current.originX + dx, panDragRef.current.originY + dy, zoom));
      return;
    }

    // 2. Semi-transparent chat hover hit-detection (so at rest pointer-events: none lets grid clicks pass through)
    if (chatPanelRef.current) {
      const r = chatPanelRef.current.getBoundingClientRect();
      const inside =
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom;
      if (inside !== chatHovered) {
        setChatHovered(inside);
      }
    }
  };

  const handleStageMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 2 && panDragRef.current.active) {
      const wasDrag = panDragRef.current.moved;
      panDragRef.current.active = false;
      setIsPanning(false);
      // Short right-click (no drag) cancels targeting mode
      if (!wasDrag && selectedActionId) {
        onCancelTargeting();
      }
    }
  };

  const handleWheel = (_e: React.WheelEvent<HTMLDivElement>) => {
    // Zoom con rotella disabilitato come richiesto (pan solo con tasto destro trascinato).
  };

  const resetCamera = () => {
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  const aliveEnemies = useMemo(() => combat.enemies.filter((e) => e.hp > 0), [combat.enemies]);
  const liveP = useMemo(() => getLiveCombatStats('player', combat.effects, player), [combat.effects, player]);

  const remainingMoveM = useMemo(() => getPlayerRemainingMoveM(player, combat), [player, combat]);
  const remainingPM = isAnimating || combat.pendingReaction ? 0 : Math.floor(remainingMoveM / CELL_METERS);
  const blockedForPlayer = useMemo(() => aliveEnemies.map((e) => ({ x: e.gx, y: e.gy })), [aliveEnemies]);

  const reachable = useMemo(
    () =>
      selectedActionId
        ? new Set<string>()
        : getReachableCells(combat.playerPos, remainingPM, combat.obstacles, blockedForPlayer),
    [selectedActionId, combat.playerPos, remainingPM, combat.obstacles, blockedForPlayer]
  );

  const previewPath = useMemo(() => {
    if (selectedActionId || !hoveredCell || !reachable.has(`${hoveredCell.x},${hoveredCell.y}`)) return [];
    return findPath(combat.playerPos, hoveredCell, combat.obstacles, blockedForPlayer);
  }, [selectedActionId, combat.playerPos, hoveredCell, reachable, combat.obstacles, blockedForPlayer]);

  const activeJutsu = useMemo(
    () =>
      selectedActionId && selectedActionId !== 'basic_atk'
        ? getAvailableJutsusForPlayer(player).find((x) => x.id === selectedActionId) || null
        : null,
    [selectedActionId, player]
  );

  const activeAreaSpec = useMemo(
    () => (activeJutsu ? getJutsuAreaSpec(activeJutsu) : null),
    [activeJutsu]
  );

  const activeTacSpec = useMemo(() => {
    if (!selectedActionId) return null;
    if (selectedActionId === 'basic_atk') {
      const der = getDerivedStats(player);
      const rawR = der.eqWeapons.length > 0 ? Math.max(...der.eqWeapons.map((w) => w.maxRange || 2)) : 2;
      const effR = rawR > 2 && combat.playerKunaiAmmo <= 0 ? 2 : rawR;
      const rawMax = Math.max(1, Math.floor(effR / CELL_METERS));
      let maxRangeCells = liveP.isBlinded && rawMax > 2 ? 2 : rawMax;
      if (liveP.rangePenalty > 0 && rawMax > 1) {
        maxRangeCells = Math.max(1, maxRangeCells - liveP.rangePenalty);
      }
      return {
        pattern: 'SINGLE' as const,
        minRangeCells: 1,
        maxRangeCells,
        requiresLoS: true,
        linearCast: maxRangeCells === 1,
      };
    }
    if (!activeJutsu) return null;
    const effStats = getEffectiveStats(player);
    const jStats = getJutsuStats(activeJutsu, effStats, player.jutsuLevels);
    const tac = getJutsuTacticalSpec(activeJutsu, jStats.finalRange);
    let maxRangeCells = liveP.isBlinded && tac.maxRangeCells > 2 ? 2 : tac.maxRangeCells;
    if (liveP.rangePenalty > 0 && tac.maxRangeCells > 0) {
      maxRangeCells = Math.max(1, maxRangeCells - liveP.rangePenalty);
    }
    return {
      ...tac,
      maxRangeCells,
      minRangeCells: maxRangeCells === 0 ? 0 : Math.min(tac.minRangeCells, maxRangeCells),
    };
  }, [selectedActionId, activeJutsu, player, combat.playerKunaiAmmo, liveP.isBlinded, liveP.rangePenalty]);

  const activeVfxSpec = useMemo(
    () => (activeJutsu ? getJutsuVfxSpec(activeJutsu) : null),
    [activeJutsu]
  );

  const atkRangeCells = activeTacSpec?.maxRangeCells || 0;
  const minRangeCells = activeTacSpec?.minRangeCells || 0;
  const requiresLoS = activeTacSpec ? activeTacSpec.requiresLoS : true;
  const linearCast = activeTacSpec ? activeTacSpec.linearCast : false;

  const hasByakugan = combat.concentration?.id === 'hy_1';
  const focusEnemyId = selectedTargetId || aliveEnemies[0]?.id || null;

  // Active persistent glyphs on the map
  const activeGlyphs = useMemo<ActiveGlyph[]>(() => combat.glyphs || [], [combat.glyphs]);
  const glyphLosBlockers = useMemo(() => getLosBlockingGlyphCells(activeGlyphs), [activeGlyphs]);
  const glyphByCell = useMemo(() => {
    const map = new Map<string, ActiveGlyph[]>();
    activeGlyphs.forEach((g) => {
      g.cells.forEach((c) => {
        const key = `${c.x},${c.y}`;
        const list = map.get(key) || [];
        list.push(g);
        map.set(key, list);
      });
    });
    return map;
  }, [activeGlyphs]);

  const hoveredGlyphs = useMemo(() => {
    if (!hoveredCell) return [];
    return glyphByCell.get(`${hoveredCell.x},${hoveredCell.y}`) || [];
  }, [hoveredCell, glyphByCell]);

  // Token blockers for Raycast LoS (other units block sight)
  const tokenBlockers = useMemo(() => aliveEnemies.map((e) => ({ x: e.gx, y: e.gy })), [aliveEnemies]);

  const isCellTargetable = (x: number, y: number): { inBand: boolean; losOk: boolean; deadzone: boolean; isSelfCast: boolean } => {
    if (!selectedActionId || !activeTacSpec) {
      return { inBand: false, losOk: false, deadzone: false, isSelfCast: false };
    }
    const isP = combat.playerPos.x === x && combat.playerPos.y === y;
    if (atkRangeCells === 0) {
      return { inBand: isP, losOk: isP, deadzone: false, isSelfCast: isP };
    }
    const obs = combat.obstacles.find((o) => o.x === x && o.y === y);
    const dist = getGridDistanceCells({ x, y }, combat.playerPos);
    const axisOk = !linearCast || x === combat.playerPos.x || y === combat.playerPos.y;
    const deadzone = !isP && dist < minRangeCells;
    const inBand = !isP && dist >= minRangeCells && dist <= atkRangeCells && axisOk;
    if (!inBand) return { inBand: false, losOk: false, deadzone, isSelfCast: false };
    const losOk =
      !requiresLoS ||
      dist <= 1 ||
      hasByakugan ||
      (!obs && hasClearLineOfSight(combat.playerPos, { x, y }, combat.obstacles, tokenBlockers, glyphLosBlockers));
    return { inBand: true, losOk: Boolean(losOk && !obs), deadzone: false, isSelfCast: false };
  };

  // Bright vivid orange AoE preview ONLY when cursor hovers a VALID targetable cell (no damage numbers!)
  const areaCellSet = useMemo(() => {
    const out = new Set<string>();
    if (!selectedActionId || !hoveredCell) return out;
    const check = isCellTargetable(hoveredCell.x, hoveredCell.y);
    if (!check.inBand || !check.losOk) return out;
    if (activeAreaSpec && activeAreaSpec.shape !== 'SINGLE') {
      getAreaCells(combat.playerPos, hoveredCell, activeAreaSpec, GRID_COLS, GRID_ROWS).forEach((c) => {
        out.add(`${c.x},${c.y}`);
      });
    } else {
      out.add(`${hoveredCell.x},${hoveredCell.y}`);
    }
    return out;
  }, [selectedActionId, hoveredCell, activeAreaSpec, combat.playerPos, atkRangeCells, minRangeCells, requiresLoS, linearCast, hasByakugan, combat.obstacles, tokenBlockers, glyphLosBlockers]);

  const tiles = useMemo(() => {
    const out: Array<{
      x: number;
      y: number;
      cx: number;
      cy: number;
      pts: string;
      fill: string;
      stroke: string;
      sw: number;
      clickable: 'cast' | 'enemy' | 'move' | null;
      enemyId?: string;
    }> = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const cx = isoX(x, y);
        const cy = isoY(x, y);
        const obs = combat.obstacles.find((o) => o.x === x && o.y === y);
        const enemy = aliveEnemies.find((e) => e.gx === x && e.gy === y);
        const isP = combat.playerPos.x === x && combat.playerPos.y === y;
        const isHover = Boolean(hoveredCell && hoveredCell.x === x && hoveredCell.y === y);
        const canMove = !selectedActionId && !obs && !enemy && !isP && reachable.has(`${x},${y}`);
        const targetInfo = isCellTargetable(x, y);
        const isTarget = Boolean(enemy && enemy.id === focusEnemyId);
        const inArea = areaCellSet.has(`${x},${y}`);

        let fill = 'rgba(255,255,255,0.015)';
        let stroke = tacticalMode ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';
        let sw = 0.7;

        if (isP) {
          fill = targetInfo.isSelfCast ? 'rgba(14,165,233,0.48)' : 'rgba(37,99,235,0.42)';
          stroke = targetInfo.isSelfCast ? '#7dd3fc' : '#60a5fa';
          sw = 1.8;
        } else if (inArea) {
          // Vivid bright orange AoE highlight centered on valid hovered cell
          fill = enemy ? 'rgba(251,146,60,0.82)' : 'rgba(249,115,22,0.55)';
          stroke = enemy ? '#fde047' : '#fb923c';
          sw = enemy ? 2.3 : 1.7;
        } else if (isHover && canMove) {
          fill = 'rgba(34,197,94,0.55)';
          stroke = '#fde047';
          sw = 1.9;
        } else if (targetInfo.inBand) {
          if (targetInfo.losOk) {
            // Valid & reachable cell: translucent cyan/azure
            fill = enemy ? 'rgba(14,165,233,0.52)' : 'rgba(14,165,233,0.30)';
            stroke = enemy ? '#bae6fd' : '#38bdf8';
            sw = enemy ? 2.0 : 1.15;
          } else {
            // Blocked by obstacle or token (LoS denied): muted gray-red, non-selectable
            fill = 'rgba(100,116,139,0.28)';
            stroke = 'rgba(248,113,113,0.42)';
            sw = 0.9;
          }
        } else if (targetInfo.deadzone) {
          fill = 'rgba(71,85,105,0.22)';
          stroke = 'rgba(148,163,184,0.35)';
          sw = 0.75;
        } else if (enemy) {
          fill = isTarget ? 'rgba(249,115,22,0.44)' : 'rgba(220,38,38,0.32)';
          stroke = isTarget ? '#fde047' : '#f87171';
          sw = isTarget ? 1.9 : 1.25;
        } else if (obs) {
          fill = obs.type === 'wall'
            ? tacticalMode ? 'rgba(15,23,42,0.92)' : 'rgba(28,25,23,0.62)'
            : tacticalMode ? 'rgba(22,101,52,0.68)' : 'rgba(22,101,52,0.36)';
          stroke = obs.type === 'wall' ? '#94a3b8' : '#86efac';
          sw = 1.1;
        } else if (canMove) {
          fill = 'rgba(52,211,153,0.24)';
          stroke = 'rgba(167,243,208,0.56)';
          sw = 0.9;
        }

        const clickable: 'cast' | 'enemy' | 'move' | null =
          selectedActionId
            ? targetInfo.inBand && targetInfo.losOk
              ? 'cast'
              : null
            : enemy
            ? 'enemy'
            : canMove
            ? 'move'
            : null;

        const pts = `${cx},${cy - HALF_H} ${cx + HALF_W},${cy} ${cx},${cy + HALF_H} ${cx - HALF_W},${cy}`;
        out.push({
          x,
          y,
          cx,
          cy,
          pts,
          fill,
          stroke,
          sw,
          clickable,
          enemyId: enemy?.id,
        });
      }
    }
    return out;
  }, [combat.obstacles, combat.playerPos, aliveEnemies, hoveredCell, reachable, selectedActionId, atkRangeCells, minRangeCells, requiresLoS, linearCast, hasByakugan, focusEnemyId, tacticalMode, areaCellSet, tokenBlockers, glyphLosBlockers]);

  const previewLinePts = useMemo(() => {
    if (previewPath.length === 0) return '';
    return [combat.playerPos, ...previewPath]
      .map((p) => `${isoX(p.x, p.y)},${isoY(p.x, p.y)}`)
      .join(' ');
  }, [combat.playerPos, previewPath]);

  const toPercent = (x: number, y: number) => ({
    left: `${(x / VIEW_W) * 100}%`,
    top: `${(y / VIEW_H) * 100}%`,
  });

  const enemyPosMap = useMemo(() => {
    const map: Record<string, GridPos> = {};
    aliveEnemies.forEach((en) => {
      map[en.id] = enemyRenderPos[en.id] || { x: en.gx, y: en.gy };
    });
    return map;
  }, [aliveEnemies, enemyRenderPos]);

  const hasImpactVfx = useMemo(
    () =>
      activeVfx.some((v) =>
        [
          'slash',
          'tai',
          'fire',
          'fire_ball',
          'fire_phoenix',
          'fire_dragon',
          'fire_annihilation',
          'explosion',
          'lightning',
          'earth',
          'earth_headhunter',
          'earth_golem',
          'earth_pillars',
          'lava_torrent',
          'water',
          'water_bullet',
          'water_dragon',
          'water_wave',
          'wind',
          'wind_gust',
          'wind_blade',
          'wind_vortex',
          'rasenshuriken',
          'ice_needles',
          'ice_mirrors',
        ].includes(v.kind)
      ),
    [activeVfx]
  );

  const cameraMoved = pan.x !== 0 || pan.y !== 0 || zoom !== 1;
  const chatHint = combat.concentration
    ? `Conc: ${combat.concentration.name}`
    : combat.maintenance
    ? `Mant: ${combat.maintenance.name}`
    : `Crit ${liveP.critPct}% · Iniz. ${liveP.initiative}${liveP.isInMist ? ' · Nella Nebbia' : ''}`;

  return (
    <div className="flex flex-col gap-1.5">
      {/* Compact Dark Wakfu/Dofus Arena Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#14181e] text-slate-200 px-3 py-1.5 rounded-lg border border-[#323d4a] text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
          <span className="font-semibold text-slate-100">Arena 20×14</span>
          <span className="text-emerald-300 font-semibold">
            PM: {remainingPM} {remainingPM === 1 ? 'casella' : 'caselle'}
          </span>
          {selectedActionId && activeTacSpec ? (
            <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold">
              <Crosshair className="w-3.5 h-3.5 text-sky-400" />
              Puntamento:{' '}
              {atkRangeCells === 0
                ? 'Sé (0c)'
                : minRangeCells === atkRangeCells
                ? `${atkRangeCells}c`
                : `${minRangeCells}–${atkRangeCells}c`}
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className={requiresLoS ? 'text-amber-300' : 'text-emerald-300'}>
                {requiresLoS ? 'LoS Sì' : 'LoS No'}
              </span>
              {linearCast && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-rose-300">Linea retta</span>
                </>
              )}
              {activeAreaSpec && activeAreaSpec.shape !== 'SINGLE' && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-orange-300">{formatAreaLabel(activeAreaSpec)}</span>
                </>
              )}
              {activeVfxSpec && (
                <span className="hidden xl:inline text-slate-400 font-normal">
                  ({activeVfxSpec.strategy} · {activeVfxSpec.zLayer})
                </span>
              )}
            </span>
          ) : (
            <span className="text-slate-400 hidden sm:inline inline-flex items-center gap-1">
              <Move className="w-3 h-3" />
              Trascina con tasto destro per scorrere · Rotella per zoom
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selectedActionId && (
            <button
              type="button"
              onClick={onCancelTargeting}
              className="whitespace-nowrap shrink-0 px-2.5 py-1 rounded-md bg-rose-950/90 hover:bg-rose-900 border border-rose-500/60 text-rose-100 font-semibold transition cursor-pointer"
            >
              Annulla (Esc)
            </button>
          )}
          {cameraMoved && (
            <button
              type="button"
              onClick={resetCamera}
              title="Riporta la visuale al centro"
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1f2630] hover:bg-[#2a3340] text-slate-200 border border-[#3e4c5c] font-semibold transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Centra
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTacticalMode}
            className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
              tacticalMode
                ? 'bg-sky-700 text-white border border-sky-400'
                : 'bg-[#1f2630] hover:bg-[#2a3340] text-slate-200 border border-[#3e4c5c]'
            }`}
          >
            {tacticalMode ? <Eye className="w-3.5 h-3.5" /> : <Grid3x3 className="w-3.5 h-3.5" />}
            {tacticalMode ? 'Sfondo' : 'Vista Tattica'}
          </button>
        </div>
      </div>

      {/* Fixed-frame Viewport with Inner Pan/Zoom Stage & Translucent Combat Chat Overlay */}
      <div
        className={`relative w-full aspect-[16/9] rounded-xl overflow-hidden border border-[#3a4654] bg-[#0f1318] shadow-2xl select-none ${
          isPanning ? 'cursor-grabbing' : selectedActionId ? 'cursor-crosshair' : 'cursor-default'
        } ${hasImpactVfx ? 'animate-arena-shake' : ''}`}
        onContextMenu={(e) => e.preventDefault()}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onMouseLeave={() => {
          setHoveredCell(null);
          setChatHovered(false);
          if (panDragRef.current.active) {
            panDragRef.current.active = false;
            setIsPanning(false);
          }
        }}
        onWheel={handleWheel}
      >
        {/* Inner pannable/zoomable stage — fixed outer container never shifts */}
        <div
          className="absolute inset-0 will-change-transform"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          <img
            src={ARENA_BACKDROP_ASSET}
            alt="Arena di combattimento"
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
          />
          {tacticalMode && (
            <div className="absolute inset-0 bg-[#0d1117]/80 pointer-events-none transition-opacity" />
          )}

          {/* Base Isometric Grid SVG */}
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="absolute inset-0 w-full h-full z-[1]"
            preserveAspectRatio="xMidYMid meet"
          >
            {tiles.map((t) => (
              <polygon
                key={`${t.x}-${t.y}`}
                points={t.pts}
                fill={t.fill}
                stroke={t.stroke}
                strokeWidth={t.sw}
                onMouseEnter={() => {
                  setHoveredCell({ x: t.x, y: t.y });
                }}
                onClick={
                  t.clickable === 'cast'
                    ? () => {
                        setHoveredCell(null);
                        onCastAtCell(t.x, t.y);
                      }
                    : t.clickable === 'enemy' && t.enemyId
                    ? () => onSelectEnemy(t.enemyId!)
                    : t.clickable === 'move'
                    ? () => {
                        setHoveredCell(null);
                        onMoveCell(t.x, t.y);
                      }
                    : undefined
                }
                className={
                  t.clickable === 'cast'
                    ? 'cursor-crosshair transition-[fill]'
                    : t.clickable === 'enemy'
                    ? 'cursor-pointer hover:fill-amber-300/50 transition-[fill]'
                    : t.clickable === 'move'
                    ? 'cursor-pointer hover:fill-emerald-300/45 transition-[fill]'
                    : ''
                }
              />
            ))}

            {/* Persistent Map Glyphs rendered cleanly on the isometric floor */}
            {activeGlyphs.map((glyph) =>
              glyph.cells.map((cell) => {
                const cx = isoX(cell.x, cell.y);
                const cy = isoY(cell.x, cell.y);
                const pts = `${cx},${cy - HALF_H + 1} ${cx + HALF_W - 1.5},${cy} ${cx},${cy + HALF_H - 1} ${cx - HALF_W + 1.5},${cy}`;
                return (
                  <polygon
                    key={`glyph-${glyph.id}-${cell.x}-${cell.y}`}
                    points={pts}
                    fill={glyph.spec.color}
                    stroke={glyph.spec.borderColor}
                    strokeWidth={1.35}
                    className="pointer-events-none animate-pulse"
                    style={{ animationDuration: '2.8s' }}
                  />
                );
              })
            )}

            {/* Enemy last-move trails */}
            {aliveEnemies.map((en) => {
              if (!en.lastPath || en.lastPath.length < 2) return null;
              const pts = en.lastPath.map((p) => `${isoX(p.x, p.y)},${isoY(p.x, p.y)}`).join(' ');
              const start = en.lastPath[0];
              return (
                <g key={`trail-${en.id}`} className="pointer-events-none">
                  <circle
                    cx={isoX(start.x, start.y)}
                    cy={isoY(start.x, start.y)}
                    r={4}
                    fill="rgba(248,113,113,0.45)"
                    stroke="#fca5a5"
                    strokeWidth={1.2}
                  />
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#f87171"
                    strokeWidth={2}
                    strokeDasharray="6 5"
                    opacity={0.78}
                    className="animate-dash-flow"
                  />
                </g>
              );
            })}

            {/* Obstacle blocks */}
            {combat.obstacles.map((o) => {
              const cx = isoX(o.x, o.y);
              const cy = isoY(o.x, o.y);
              const isWall = o.type === 'wall';
              const topY = cy - (isWall ? 22 : 12);
              return (
                <g key={`obs-${o.x}-${o.y}`} className="pointer-events-none" opacity={tacticalMode ? 0.94 : 0.78}>
                  <polygon
                    points={`${cx},${topY - HALF_H} ${cx + HALF_W},${topY} ${cx},${topY + HALF_H} ${cx - HALF_W},${topY}`}
                    fill={isWall ? '#475569' : '#2d6a4f'}
                    stroke={isWall ? '#cbd5e1' : '#86efac'}
                    strokeWidth={1}
                  />
                  <polygon
                    points={`${cx - HALF_W},${topY} ${cx},${topY + HALF_H} ${cx},${cy + HALF_H} ${cx - HALF_W},${cy}`}
                    fill={isWall ? '#1e293b' : '#1b4332'}
                    stroke="#0f172a"
                    strokeWidth={0.8}
                  />
                  <polygon
                    points={`${cx + HALF_W},${topY} ${cx},${topY + HALF_H} ${cx},${cy + HALF_H} ${cx + HALF_W},${cy}`}
                    fill={isWall ? '#334155' : '#1f513c'}
                    stroke="#0f172a"
                    strokeWidth={0.8}
                  />
                </g>
              );
            })}

            {/* Hover walk path preview */}
            {previewLinePts && (
              <polyline
                points={previewLinePts}
                fill="none"
                stroke="#fde047"
                strokeWidth={2.6}
                strokeDasharray="6 4"
                className="pointer-events-none animate-dash-flow"
              />
            )}
          </svg>

          {/* Persistent Ground-level Water VFX */}
          <WaterJutsuPersistentLayer
            items={combat.persistentVfx || []}
            playerPos={playerRenderPos}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="ground"
          />

          {/* Persistent Ground-level Fire Ash VFX */}
          <FireJutsuPersistentLayer
            items={combat.persistentVfx || []}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
          />

          {/* Persistent Ground-level Earth Swamp VFX */}
          <EarthJutsuPersistentLayer
            items={combat.persistentVfx || []}
            playerPos={playerRenderPos}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="ground"
          />

          {/* Persistent Ground-level Genjutsu VFX */}
          <GenjutsuPersistentLayer
            items={combat.persistentVfx || []}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="ground"
          />

          {/* Dofus/Wakfu DUAL LAYER — BACK halves (behind unit tokens z-[3]) */}
          <WaterJutsuPersistentLayer
            items={combat.persistentVfx || []}
            playerPos={playerRenderPos}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="front"
            side="back"
          />
          <WindJutsuPersistentLayer
            items={combat.persistentVfx || []}
            playerPos={playerRenderPos}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            side="back"
          />
          <EarthJutsuPersistentLayer
            items={combat.persistentVfx || []}
            playerPos={playerRenderPos}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="front"
            side="back"
          />
          <GenjutsuPersistentLayer
            items={combat.persistentVfx || []}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="front"
            side="back"
          />

          {/* Transient GROUND & DUAL-BACK sprite-sheet VFX */}
          {(() => {
            const groundOrBackVfx = activeVfx.filter((v) => {
              const z = v.zLayer || getVfxSpecByKind(v.kind).zLayer;
              return z === 'GROUND' || z === 'DUAL';
            });
            if (groundOrBackVfx.length === 0) return null;
            return (
              <div className="absolute inset-0 z-[2] pointer-events-none">
                <WaterJutsuVfxLayer items={groundOrBackVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="back" />
                <WindJutsuVfxLayer items={groundOrBackVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="back" />
                <IceJutsuVfxLayer items={groundOrBackVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="back" />
                <FireJutsuVfxLayer items={groundOrBackVfx.filter((v) => (v.zLayer || getVfxSpecByKind(v.kind).zLayer) === 'GROUND')} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} />
                <EarthJutsuVfxLayer items={groundOrBackVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="back" />
                <GenjutsuVfxLayer items={groundOrBackVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="back" />
              </div>
            );
          })()}

          {/* Animated Dofus-style Isometric Sprites Layer */}
          <div className="absolute inset-0 z-[3] pointer-events-none">
            <div
              title={player.name}
              style={{
                position: 'absolute',
                ...toPercent(isoX(playerRenderPos.x, playerRenderPos.y), isoY(playerRenderPos.x, playerRenderPos.y)),
                zIndex: 10 + Math.round(playerRenderPos.x + playerRenderPos.y),
                transition: 'left 250ms linear, top 250ms linear',
              }}
            >
              <div className="-translate-x-1/2 -translate-y-[90%]">
                <PlayerIsoSprite
                  player={player}
                  pose={playerPose}
                  facing={playerFacing}
                  hasAura={Boolean(combat.concentration)}
                  isActiveTurn={activeTurnId === 'player'}
                />
              </div>
            </div>

            {aliveEnemies.map((en) => {
              const pos = enemyPosMap[en.id] || { x: en.gx, y: en.gy };
              const pose = enemyPoses[en.id] || 'idle';
              const facing = enemyFacings[en.id] || 'left';
              const enemyEffects = combat.effects.filter(
                (e) => e.target === 'enemy' && e.targetId === en.id
              );
              const stShorts = enemyEffects
                .filter((e) => e.statusId)
                .map((e) => STATUS_CATALOG[e.statusId!]?.short || '');
              return (
                <div
                  key={en.id}
                  title={en.name}
                  style={{
                    position: 'absolute',
                    ...toPercent(isoX(pos.x, pos.y), isoY(pos.x, pos.y)),
                    zIndex: 10 + Math.round(pos.x + pos.y),
                    transition: 'left 250ms linear, top 250ms linear',
                  }}
                >
                  <div className="-translate-x-1/2 -translate-y-[90%] relative">
                    <EnemyIsoSprite
                      enemy={en}
                      selected={en.id === focusEnemyId}
                      statuses={stShorts.filter(Boolean)}
                      pose={pose}
                      facing={facing}
                      isActiveTurn={activeTurnId === en.id}
                    />
                    {enemyEffects.length > 0 && (
                      <div className="pointer-events-auto absolute -bottom-2.5 left-1/2 -translate-x-1/2 flex justify-center">
                        <ActiveStatusBar effects={enemyEffects} compact />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Hover walk cost tag in PM cells */}
            {hoveredCell && previewPath.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  ...toPercent(isoX(hoveredCell.x, hoveredCell.y), isoY(hoveredCell.x, hoveredCell.y)),
                  zIndex: 90,
                }}
              >
                <span className="-translate-x-1/2 -translate-y-[125%] block whitespace-nowrap bg-emerald-950/95 text-emerald-200 border border-emerald-300 text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums">
                  {previewPath.length} PM
                </span>
              </div>
            )}

            {/* Hover Token Inspection Panel (Dofus / Wakfu style) */}
            {hoveredCell && (() => {
              const hoveredPlayer =
                hoveredCell.x === combat.playerPos.x && hoveredCell.y === combat.playerPos.y;
              const hoveredEnemy = aliveEnemies.find(
                (e) => e.gx === hoveredCell.x && e.gy === hoveredCell.y
              );
              if (!hoveredPlayer && !hoveredEnemy) return null;
              return (
                <div
                  style={{
                    position: 'absolute',
                    ...toPercent(
                      isoX(hoveredCell.x, hoveredCell.y),
                      isoY(hoveredCell.x, hoveredCell.y) - 62
                    ),
                    zIndex: 98,
                  }}
                  className="pointer-events-none"
                >
                  <div className="-translate-x-1/2 -translate-y-full">
                    <TokenInspectCard
                      side={hoveredPlayer ? 'player' : 'enemy'}
                      player={player}
                      enemy={hoveredEnemy}
                      combat={combat}
                    />
                  </div>
                </div>
              );
            })()}

            {/* Hover tooltip for persistent glyphs on the floor */}
            {hoveredCell && hoveredGlyphs.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  ...toPercent(isoX(hoveredCell.x, hoveredCell.y), isoY(hoveredCell.x, hoveredCell.y) - 24),
                  zIndex: 95,
                }}
                className="pointer-events-none"
              >
                <div className="-translate-x-1/2 -translate-y-full flex flex-col gap-1 min-w-[175px] max-w-[230px] rounded-md border border-cyan-400/70 bg-slate-950/95 px-2.5 py-1.5 text-left shadow-xl backdrop-blur-sm">
                  {hoveredGlyphs.map((g) => (
                    <div key={g.id} className="flex flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-cyan-200 leading-tight">{g.name}</span>
                        <span className="shrink-0 rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] font-bold text-amber-300 tabular-nums">
                          {g.rounds}t
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-200 leading-snug">
                        {g.spec.effectSummary}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Dofus/Wakfu DUAL LAYER — FRONT halves (in front of unit tokens z-[3]) */}
          <WaterJutsuPersistentLayer
            items={combat.persistentVfx || []}
            playerPos={playerRenderPos}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="front"
            side="front"
          />
          <WindJutsuPersistentLayer
            items={combat.persistentVfx || []}
            playerPos={playerRenderPos}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            side="front"
          />
          <EarthJutsuPersistentLayer
            items={combat.persistentVfx || []}
            playerPos={playerRenderPos}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="front"
            side="front"
          />
          <GenjutsuPersistentLayer
            items={combat.persistentVfx || []}
            enemyPosMap={enemyPosMap}
            isoX={isoX}
            isoY={isoY}
            viewW={VIEW_W}
            viewH={VIEW_H}
            layer="front"
            side="front"
          />

          {/* Attack / Jutsu VFX Overlay SVG */}
          {activeVfx.length > 0 && (
            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className="absolute inset-0 w-full h-full z-[5] pointer-events-none"
              preserveAspectRatio="xMidYMid meet"
            >
              <CombatVfxLayer items={activeVfx} isoX={isoX} isoY={isoY} />
            </svg>
          )}

          {/* Transient FRONT & DUAL-FRONT sprite-sheet VFX */}
          {(() => {
            const frontVfx = activeVfx.filter((v) => {
              const z = v.zLayer || getVfxSpecByKind(v.kind).zLayer;
              return z === 'FRONT' || z === 'DUAL';
            });
            if (frontVfx.length === 0) return null;
            return (
              <>
                <WaterBulletVfxLayer items={frontVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} />
                <WaterJutsuVfxLayer items={frontVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="front" />
                <WindJutsuVfxLayer items={frontVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="front" />
                <IceJutsuVfxLayer items={frontVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="front" />
                <FireJutsuVfxLayer items={frontVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} />
                <EarthJutsuVfxLayer items={frontVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="front" />
                <LavaJutsuVfxLayer items={frontVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} />
                <GenjutsuVfxLayer items={frontVfx} isoX={isoX} isoY={isoY} viewW={VIEW_W} viewH={VIEW_H} side="front" />
              </>
            );
          })()}

          {/* Floating Damage / Heal / Chakra / Status Popups */}
          <div className="absolute inset-0 z-[6] pointer-events-none">
            {(() => {
              const tileCounts = new Map<string, number>();
              return popups.map((p) => {
                const key = `${p.x},${p.y}`;
                const stackIdx = tileCounts.get(key) || 0;
                tileCounts.set(key, stackIdx + 1);
                const toneClass =
                  p.tone === 'crit'
                    ? 'dmg-float-crit text-[19px] font-black tracking-tight'
                    : p.tone === 'damage'
                    ? 'dmg-float-damage text-[16px] font-black tracking-tight'
                    : p.tone === 'heal'
                    ? 'dmg-float-heal text-[16px] font-black tracking-tight'
                    : p.tone === 'chakra'
                    ? 'dmg-float-chakra text-[16px] font-black tracking-tight'
                    : p.tone === 'status'
                    ? 'text-fuchsia-200 text-xs font-extrabold dmg-float-outline'
                    : 'text-slate-100 text-xs font-bold dmg-float-outline';
                const baseAnchor = toPercent(isoX(p.x, p.y), isoY(p.x, p.y) - 56 - stackIdx * 20);
                return (
                  <div
                    key={p.id}
                    style={{
                      position: 'absolute',
                      ...baseAnchor,
                    }}
                  >
                    <span
                      style={{ animationDelay: `${stackIdx * 90}ms` }}
                      className={`block whitespace-nowrap tabular-nums animate-dmg-pop ${toneClass}`}
                    >
                      {p.text}
                    </span>
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* Semi-transparent floating Combat Chat Overlay (fixed inside viewport, outside pan/zoom!) */}
        <CombatChatOverlay
          logs={combat.logs}
          statusHint={chatHint}
          hovered={chatHovered}
          panelRef={chatPanelRef}
          onLeave={() => setChatHovered(false)}
        />
      </div>
    </div>
  );
}
