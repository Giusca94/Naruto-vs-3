import { ARMOR_CATALOG, CONSUMABLE_CATALOG, STATUS_CATALOG, WEAPON_CATALOG, formatStatBonuses, makeGearInstance, rollDropStatBonuses } from './items';
import {
  getAreaCells,
  getAvailableJutsusForPlayer,
  getJutsuAreaSpec,
  getJutsuCooldown,
  getJutsuStats,
  getJutsuTacticalSpec,
  getJutsuVfxSpec,
} from './jutsus';
import { buildMissionData } from './missions';
import {
  BASE_PA,
  BASE_PM,
  CELL_METERS,
  MAX_AP_LOSS_PER_TURN,
  MAX_PM_LOSS_PER_TURN,
  RANK_PROMOTION_POINTS,
  computeFinalDamage,
  computeMaxChakra,
  computeMaxHp,
  getControlResistChance,
  getDerivedStats,
  getEffectiveAffinityPct,
  getEffectiveRangeMeters,
  getEffectiveResistancePct,
  getEffectiveStats,
  getElementMultiplier,
  getExpForLevel,
  getGridDistanceCells,
  getGridDistanceMeters,
  getLiveCombatStats,
  getStatMod,
  hasElementAdvantage,
  isProficientWithWeapon,
} from './rules';
import { playSfx } from './sfx';
import type {
  ActiveEffect,
  ActiveGlyph,
  ArenaObstacle,
  CombatLogEntry,
  CombatLogIcon,
  CombatState,
  CombatVfx,
  Enemy,
  FloatingText,
  GridPos,
  JutsuDef,
  LogSegment,
  PersistentVfx,
  PlaybackEvent,
  Player,
  StatusId,
  TurnBudget,
  VfxKind,
} from './types';

// Expanded 20x14 tactical grid (40m x 28m) so enemies maneuver freely and ranged fights breathe.
export const GRID_COLS = 20;
export const GRID_ROWS = 14;
export const PLAYER_SPAWN: GridPos = { x: 3, y: 6 };

export const ARENA_OBSTACLES: ArenaObstacle[] = [
  // Corner framing walls (never blocking spawn lanes)
  { x: 0, y: 0, type: 'wall' },
  { x: 1, y: 0, type: 'wall' },
  { x: 0, y: 1, type: 'wall' },
  { x: 18, y: 0, type: 'wall' },
  { x: 19, y: 0, type: 'wall' },
  { x: 19, y: 1, type: 'wall' },
  { x: 0, y: 12, type: 'wall' },
  { x: 0, y: 13, type: 'wall' },
  { x: 1, y: 13, type: 'wall' },
  { x: 18, y: 13, type: 'wall' },
  { x: 19, y: 12, type: 'wall' },
  { x: 19, y: 13, type: 'wall' },

  // Tactical midfield cover & pillars (plenty of flanking paths on all rows)
  { x: 6, y: 3, type: 'cover' },
  { x: 6, y: 10, type: 'cover' },
  { x: 9, y: 5, type: 'wall' },
  { x: 9, y: 8, type: 'wall' },
  { x: 12, y: 2, type: 'cover' },
  { x: 12, y: 11, type: 'cover' },
  { x: 13, y: 6, type: 'cover' },
  { x: 14, y: 7, type: 'cover' },
];

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

function posKey(x: number, y: number): string {
  return `${x},${y}`;
}

function makeLog(
  kind: CombatLogEntry['kind'],
  icon: CombatLogIcon,
  round: number | undefined,
  segments: LogSegment[],
  title?: string
): CombatLogEntry {
  return {
    id: uid('log'),
    kind,
    icon,
    round,
    title,
    body: segments.map((s) => s.text).join(''),
    segments,
  };
}

export function isCellInBounds(x: number, y: number): boolean {
  return x >= 0 && x < GRID_COLS && y >= 0 && y < GRID_ROWS;
}

export function isObstacle(obstacles: ArenaObstacle[], x: number, y: number): boolean {
  return obstacles.some((o) => o.x === x && o.y === y);
}

/** Pick collision-free, non-obstacle east-side spawn coordinates for every enemy. */
export function pickEnemySpawns(count: number, obstacles: ArenaObstacle[] = ARENA_OBSTACLES): GridPos[] {
  const preferred: GridPos[] =
    count === 1
      ? [{ x: 16, y: 6 }]
      : [
          { x: 15, y: 4 },
          { x: 16, y: 9 },
          { x: 17, y: 6 },
          { x: 15, y: 11 },
        ];

  const chosen: GridPos[] = [];
  const used = new Set<string>([posKey(PLAYER_SPAWN.x, PLAYER_SPAWN.y)]);

  const isFree = (p: GridPos) =>
    isCellInBounds(p.x, p.y) && !isObstacle(obstacles, p.x, p.y) && !used.has(posKey(p.x, p.y));

  for (let i = 0; i < count; i++) {
    const candidate = preferred[i];
    if (candidate && isFree(candidate)) {
      chosen.push(candidate);
      used.add(posKey(candidate.x, candidate.y));
      continue;
    }
    let found: GridPos | null = null;
    for (let x = GRID_COLS - 3; x >= 11 && !found; x--) {
      for (let y = 2; y < GRID_ROWS - 2 && !found; y++) {
        if (isFree({ x, y })) found = { x, y };
      }
    }
    const fallback = found || { x: Math.min(GRID_COLS - 2, 14 + i), y: Math.min(GRID_ROWS - 2, 4 + i * 3) };
    chosen.push(fallback);
    used.add(posKey(fallback.x, fallback.y));
  }
  return chosen;
}

export function getLosBlockingGlyphCells(glyphs?: ActiveGlyph[]): GridPos[] {
  if (!glyphs || glyphs.length === 0) return [];
  const out: GridPos[] = [];
  glyphs.forEach((g) => {
    if (g.spec.blocksLoS) {
      g.cells.forEach((c) => out.push(c));
    }
  });
  return out;
}

export function hasClearLineOfSight(
  posA: GridPos,
  posB: GridPos,
  obstacles: ArenaObstacle[],
  blockerTokens: GridPos[] = [],
  extraBlockers: GridPos[] = []
): boolean {
  const walls = obstacles.filter((o) => o.type === 'wall');
  const blockers = new Set<string>();
  walls.forEach((w) => blockers.add(posKey(w.x, w.y)));
  blockerTokens.forEach((t) => {
    if (
      !(t.x === posA.x && t.y === posA.y) &&
      !(t.x === posB.x && t.y === posB.y)
    ) {
      blockers.add(posKey(t.x, t.y));
    }
  });
  extraBlockers.forEach((b) => {
    if (
      !(b.x === posA.x && b.y === posA.y) &&
      !(b.x === posB.x && b.y === posB.y)
    ) {
      blockers.add(posKey(b.x, b.y));
    }
  });
  if (blockers.size === 0) return true;

  const dx = posB.x - posA.x;
  const dy = posB.y - posA.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
  if (steps <= 1) return true;

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const fx = posA.x + dx * t;
    const fy = posA.y + dy * t;
    const cx = Math.round(fx);
    const cy = Math.round(fy);
    if (
      (cx === posA.x && cy === posA.y) ||
      (cx === posB.x && cy === posB.y)
    ) {
      continue;
    }
    if (blockers.has(posKey(cx, cy))) return false;
  }
  return true;
}

/** Syncs all zone aura effects instantaneously based on current unit coordinates and active glyphs. */
export function syncGlyphAuras(
  effects: ActiveEffect[],
  glyphs: ActiveGlyph[] | undefined,
  playerPos: GridPos,
  enemies: Enemy[]
): ActiveEffect[] {
  const nonZone = effects.filter((e) => !e.isZoneAura);
  if (!glyphs || glyphs.length === 0) return nonZone;

  const next = [...nonZone];
  const cellSetByGlyph = glyphs.map((g) => ({
    glyph: g,
    keys: new Set(g.cells.map((c) => posKey(c.x, c.y))),
  }));

  const pKey = posKey(playerPos.x, playerPos.y);
  cellSetByGlyph.forEach(({ glyph, keys }) => {
    if (keys.has(pKey)) {
      next.push({
        id: `zone_${glyph.id}_player`,
        target: 'player',
        targetId: 'player',
        name: glyph.name,
        statusId: glyph.spec.auraStatusId,
        potency: 1,
        rounds: glyph.rounds,
        dotDmg: glyph.spec.dotDmg,
        isZoneAura: true,
        sourceGlyphId: glyph.id,
        customDesc: glyph.spec.effectSummary,
      });
    }
  });

  enemies.forEach((en) => {
    if (en.hp <= 0) return;
    const eKey = posKey(en.gx, en.gy);
    cellSetByGlyph.forEach(({ glyph, keys }) => {
      if (keys.has(eKey)) {
        next.push({
          id: `zone_${glyph.id}_${en.id}`,
          target: 'enemy',
          targetId: en.id,
          name: glyph.name,
          statusId: glyph.spec.auraStatusId,
          potency: 1,
          rounds: glyph.rounds,
          dotDmg: glyph.spec.dotDmg,
          isZoneAura: true,
          sourceGlyphId: glyph.id,
          customDesc: glyph.spec.effectSummary,
        });
      }
    });
  });

  return next;
}

/** Moves a target tile-by-tile along the dominant axis from origin (push away or pull toward). */
function applyDisplacement(
  origin: GridPos,
  target: GridPos,
  cells: number,
  isPull: boolean,
  obstacles: ArenaObstacle[],
  occupied: GridPos[],
  casterLevel: number
): { finalPos: GridPos; path: GridPos[]; collided: boolean; collisionDmg: number } {
  const vx = target.x - origin.x;
  const vy = target.y - origin.y;
  let dx = 0;
  let dy = 0;
  if (Math.abs(vx) >= Math.abs(vy)) {
    dx = vx < 0 ? -1 : 1;
  } else {
    dy = vy < 0 ? -1 : 1;
  }
  if (isPull) {
    dx = -dx;
    dy = -dy;
  }
  const occSet = new Set(occupied.map((p) => posKey(p.x, p.y)));
  let cur = { ...target };
  const path: GridPos[] = [];
  let collided = false;

  for (let step = 0; step < cells; step++) {
    const nx = cur.x + dx;
    const ny = cur.y + dy;
    if (isPull && nx === origin.x && ny === origin.y) break;
    if (!isCellInBounds(nx, ny) || isObstacle(obstacles, nx, ny) || occSet.has(posKey(nx, ny))) {
      collided = true;
      break;
    }
    cur = { x: nx, y: ny };
    path.push(cur);
  }
  const collisionDmg = collided && !isPull ? 8 + casterLevel * 2 : 0;
  return { finalPos: cur, path, collided, collisionDmg };
}

const DIRS_8: GridPos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

/** True BFS shortest path using Chebyshev 8-direction movement around obstacles and units. */
export function findPath(
  start: GridPos,
  goal: GridPos,
  obstacles: ArenaObstacle[],
  blocked: GridPos[],
  allowGoalBlocked = false
): GridPos[] {
  if (start.x === goal.x && start.y === goal.y) return [];
  const blockedSet = new Set(blocked.map((b) => posKey(b.x, b.y)));
  if (!allowGoalBlocked && (isObstacle(obstacles, goal.x, goal.y) || blockedSet.has(posKey(goal.x, goal.y)))) {
    return [];
  }

  const queue: GridPos[] = [start];
  const visited = new Set<string>([posKey(start.x, start.y)]);
  const parent = new Map<string, GridPos>();

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === goal.x && cur.y === goal.y) {
      const path: GridPos[] = [];
      let step: GridPos | undefined = cur;
      while (step && !(step.x === start.x && step.y === start.y)) {
        path.unshift(step);
        step = parent.get(posKey(step.x, step.y));
      }
      return path;
    }

    for (const d of DIRS_8) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (!isCellInBounds(nx, ny)) continue;
      const nk = posKey(nx, ny);
      if (visited.has(nk)) continue;
      const isGoal = nx === goal.x && ny === goal.y;
      if (!isGoal && (isObstacle(obstacles, nx, ny) || blockedSet.has(nk))) continue;
      if (isGoal && !allowGoalBlocked && (isObstacle(obstacles, nx, ny) || blockedSet.has(nk))) continue;
      // Avoid diagonal corner-cutting between two adjacent walls.
      if (d.x !== 0 && d.y !== 0) {
        if (isObstacle(obstacles, cur.x + d.x, cur.y) && isObstacle(obstacles, cur.x, cur.y + d.y)) {
          continue;
        }
      }
      visited.add(nk);
      parent.set(nk, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return [];
}

/** BFS reachable cells within maxSteps, ignoring occupied cells. */
export function getReachableCells(
  start: GridPos,
  maxSteps: number,
  obstacles: ArenaObstacle[],
  blocked: GridPos[]
): Map<string, number> {
  const distances = new Map<string, number>();
  if (maxSteps <= 0) return distances;
  const blockedSet = new Set(blocked.map((b) => posKey(b.x, b.y)));
  const queue: Array<{ x: number; y: number; dist: number }> = [{ x: start.x, y: start.y, dist: 0 }];
  distances.set(posKey(start.x, start.y), 0);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.dist >= maxSteps) continue;
    for (const d of DIRS_8) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (!isCellInBounds(nx, ny)) continue;
      const nk = posKey(nx, ny);
      if (distances.has(nk)) continue;
      if (isObstacle(obstacles, nx, ny) || blockedSet.has(nk)) continue;
      if (d.x !== 0 && d.y !== 0) {
        if (isObstacle(obstacles, cur.x + d.x, cur.y) && isObstacle(obstacles, cur.x, cur.y + d.y)) {
          continue;
        }
      }
      distances.set(nk, cur.dist + 1);
      queue.push({ x: nx, y: ny, dist: cur.dist + 1 });
    }
  }
  distances.delete(posKey(start.x, start.y));
  return distances;
}

function chooseEnemyMovePath(
  en: Enemy,
  playerPos: GridPos,
  maxSteps: number,
  desiredRangeM: number,
  obstacles: ArenaObstacle[],
  otherEnemies: Enemy[],
  losBlockers: GridPos[] = []
): GridPos[] {
  if (maxSteps <= 0) return [];
  const blocked: GridPos[] = [
    playerPos,
    ...otherEnemies.filter((o) => o.hp > 0 && o.id !== en.id).map((o) => ({ x: o.gx, y: o.gy })),
  ];
  const reachable = getReachableCells({ x: en.gx, y: en.gy }, maxSteps, obstacles, blocked);
  if (reachable.size === 0) return [];

  const curDistM = getGridDistanceMeters({ x: en.gx, y: en.gy }, playerPos);
  const curLos = curDistM <= 2 || hasClearLineOfSight({ x: en.gx, y: en.gy }, playerPos, obstacles, [], losBlockers);

  // Ranged units (Ninjutser/Genjutser) prefer keeping tactical distance with clear LOS.
  const isRangedRole = en.role === 'Ninjutser' || en.role === 'Genjutser';
  const targetBandMin = isRangedRole ? Math.min(8, Math.max(4, desiredRangeM - 6)) : 2;
  const targetBandMax = Math.max(2, desiredRangeM);

  const curIdeal = curDistM >= targetBandMin && curDistM <= targetBandMax && curLos;
  if (curIdeal) return [];

  // Score every reachable cell and pick the best tactical spot.
  let bestCell: GridPos | null = null;
  let bestScore = -Infinity;

  reachable.forEach((steps, key) => {
    const [cx, cy] = key.split(',').map(Number);
    const cell = { x: cx, y: cy };
    const distM = getGridDistanceMeters(cell, playerPos);
    const los = distM <= 2 || hasClearLineOfSight(cell, playerPos, obstacles, [], losBlockers);

    let score = 0;
    if (isRangedRole && desiredRangeM >= 6) {
      if (distM >= targetBandMin && distM <= targetBandMax) score += 60;
      else if (distM < targetBandMin) score += 10 + distM * 3;
      else score += 35 - (distM - targetBandMax) * 2.5;
      if (los && distM <= targetBandMax) score += 35;
      // Avoid ending directly adjacent to player when ranged.
      if (distM <= 2) score -= 25;
      // Spread slightly from allies.
      const nearAlly = otherEnemies.some(
        (o) => o.hp > 0 && o.id !== en.id && Math.max(Math.abs(o.gx - cx), Math.abs(o.gy - cy)) <= 1
      );
      if (nearAlly) score -= 8;
    } else {
      // Melee / Taijutser / Ibrido closing in
      const wantDist = Math.max(2, desiredRangeM);
      if (distM <= wantDist && los) score += 70;
      score -= Math.abs(distM - wantDist) * 4;
      if (distM <= 2) score += 20;
      if (los) score += 12;
      // Encourage slight flanking around pillars
      score -= steps * 0.4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestCell = cell;
    }
  });

  if (!bestCell) return [];
  const chosenCell = bestCell as GridPos;

  // If best cell still isn't close enough and we are trying to close in around a wall, run full BFS toward player.
  const fullPath = findPath({ x: en.gx, y: en.gy }, chosenCell, obstacles, blocked);
  if (fullPath.length > 0) return fullPath.slice(0, maxSteps);

  const towardPlayer = findPath({ x: en.gx, y: en.gy }, playerPos, obstacles, blocked, true);
  if (towardPlayer.length > 1) {
    return towardPlayer.slice(0, Math.min(maxSteps, towardPlayer.length - 1));
  }
  return [];
}

function tickCooldowns(cd: Record<string, number>): Record<string, number> {
  const next: Record<string, number> = {};
  Object.keys(cd).forEach((k) => {
    const val = cd[k] - 1;
    if (val > 0) next[k] = val;
  });
  return next;
}

function applyNonStacking(
  effects: ActiveEffect[],
  target: 'player' | 'enemy',
  targetId: string,
  statusId: StatusId,
  potency: number,
  rounds: number,
  dotDmg = 0,
  extra: Partial<ActiveEffect> = {}
): { next: ActiveEffect[]; applied: boolean } {
  if (effects.some((e) => e.target === target && e.targetId === targetId && e.statusId === statusId)) {
    return { next: effects, applied: false };
  }
  return {
    next: [
      ...effects,
      {
        id: uid('eff'),
        target,
        targetId,
        statusId,
        potency,
        rounds,
        dotDmg,
        ...extra,
      },
    ],
    applied: true,
  };
}

function rollInitiative(player: Player, enemies: Enemy[]) {
  const der = getDerivedStats(player);
  const list = [
    {
      side: 'player' as const,
      id: 'player',
      name: player.name,
      init: der.initiative + Math.floor(Math.random() * 5),
      agi: der.effStats.agi,
    },
    ...enemies
      .filter((e) => e.hp > 0)
      .map((en) => ({
        side: 'enemy' as const,
        id: en.id,
        name: en.name,
        init: (en.initiative ?? Math.round(en.agi * 3 + en.mnd)) + Math.floor(Math.random() * 5),
        agi: en.agi,
      })),
  ];
  list.sort((a, b) => b.init - a.init || b.agi - a.agi);
  return list;
}

export function createFreshTurnBudget(paDebt = 0, pmMax = BASE_PM): TurnBudget {
  const safeDebt = Math.max(0, Math.min(BASE_PA, paDebt));
  return {
    paMax: BASE_PA,
    paLeft: Math.max(0, BASE_PA - safeDebt),
    paDebtCurrent: safeDebt,
    paDebtNextTurn: 0,
    pmMax: Math.max(0, pmMax),
    pmUsed: 0,
    bonusMoveCells: 0,
    moveUsedM: 0,
    bonusMoveM: 0,
    usedItem: false,
    usedDash: false,
    usedReactionThisRound: false,
    maintTicked: false,
    apLossTakenThisTurn: 0,
    pmLossTakenThisTurn: 0,
  };
}

export const FLASH_STEP_CD = 3;

export function getPlayerTotalMoveCells(player: Player, state: CombatState): number {
  const live = getLiveCombatStats('player', state.effects, player);
  if (live.isImmobile) return 0;
  const baseCells = Math.max(0, Math.round(live.speed / CELL_METERS));
  return Math.max(0, baseCells + (state.turnBudget?.bonusMoveCells || 0));
}

export function getPlayerRemainingMoveCells(player: Player, state: CombatState): number {
  return Math.max(0, getPlayerTotalMoveCells(player, state) - (state.turnBudget?.pmUsed || 0));
}

export function getPlayerTotalMoveM(player: Player, state: CombatState): number {
  return getPlayerTotalMoveCells(player, state) * CELL_METERS;
}

export function getPlayerRemainingMoveM(player: Player, state: CombatState): number {
  return getPlayerRemainingMoveCells(player, state) * CELL_METERS;
}

function pushPersistentEndVfx(
  removed: PersistentVfx[],
  enemies: Enemy[],
  playerPos: GridPos,
  vfxOut: CombatVfx[],
  eventsOut?: PlaybackEvent[]
) {
  const endVfxList: CombatVfx[] = [];
  removed.forEach((pv) => {
    // Grande Onda persistent puddle already uses Frame 3 — no separate crumble frame exists
    if (pv.kind === 'water_wave') return;
    let anchor = pv.anchor;
    if (pv.targetSide === 'player') {
      anchor = playerPos;
    } else if (pv.targetSide === 'enemy' && pv.targetId) {
      const en = enemies.find((e) => e.id === pv.targetId);
      if (en) anchor = { x: en.gx, y: en.gy };
    }
    const endFx: CombatVfx = {
      id: uid('vfx'),
      kind: pv.kind,
      from: anchor,
      to: anchor,
      facingFrom: pv.facingFrom,
      phase: 'end',
    };
    vfxOut.push(endFx);
    endVfxList.push(endFx);
  });
  if (eventsOut && endVfxList.length > 0) {
    eventsOut.push({
      side: 'player',
      id: 'player',
      kind: 'cast',
      vfx: endVfxList,
    });
  }
}

export function inferJutsuVfx(j: JutsuDef | null, fallbackElement?: string): VfxKind {
  if (!j) return 'tai';
  if (j.id === 'kawarimi' || j.id === 'bunshin') return 'smoke';
  if (j.id === 'el_water_1') return 'water_bullet';
  if (j.id === 'el_water_mist') return 'water_mist';
  if (j.id === 'el_water_wall') return 'water_wall';
  if (j.id === 'el_water_prison') return 'water_prison';
  if (j.id === 'el_water_2') return 'water_dragon';
  if (j.id === 'el_water_3') return 'water_wave';
  if (j.id === 'el_fire_1') return 'fire_ball';
  if (j.id === 'el_fire_2') return 'fire_phoenix';
  if (j.id === 'el_fire_3') return 'fire_ash';
  if (j.id === 'el_fire_4') return 'fire_dragon';
  if (j.id === 'el_fire_5') return 'fire_annihilation';
  if (j.id === 'el_earth_wall') return 'earth_wall';
  if (j.id === 'el_earth_1') return 'earth_headhunter';
  if (j.id === 'el_earth_2') return 'earth_swamp';
  if (j.id === 'el_earth_3') return 'earth_golem';
  if (j.id === 'el_earth_4') return 'earth_pillars';
  if (j.id === 'te_1') return 'lava_torrent';
  if (j.id === 'el_wind_1') return 'wind_gust';
  if (j.id === 'el_wind_buff') return 'wind_veil';
  if (j.id === 'el_wind_2') return 'wind_blade';
  if (j.id === 'el_wind_vortex') return 'wind_vortex';
  if (j.id === 'el_wind_3') return 'rasenshuriken';
  if (j.id === 'yu_1') return 'ice_needles';
  if (j.id === 'yu_2') return 'ice_mirrors';
  if (j.id === 'kai') return 'gen_kai';
  if (j.id === 'kokohi') return 'gen_kokohi';
  if (j.id === 'magen_jubaku') return 'gen_jubaku';
  if (j.id === 'nehan_shoja') return 'gen_nirvana';
  if (j.id === 'gen_kokuangyo') return 'gen_darkness';
  if (j.category === 'heal') return 'heal';
  if (j.category === 'buff' || j.category === 'toggle') return 'buff';
  if (j.reqElement === 'Fuoco' || j.id.includes('fire')) return 'fire';
  if (j.reqElement === 'Acqua' || j.id.includes('water')) return 'water';
  if (j.reqElement === 'Vento' || j.id.includes('wind')) return 'wind';
  if (j.reqElement === 'Terra' || j.id.includes('earth')) return 'earth';
  if (j.reqElement === 'Fulmine' || j.id.includes('light')) return 'lightning';
  if (j.type === 'gen') return 'genjutsu';
  if (j.type === 'tai') return 'tai';
  if (fallbackElement?.includes('Fuoco')) return 'fire';
  if (fallbackElement?.includes('Acqua')) return 'water';
  if (fallbackElement?.includes('Vento')) return 'wind';
  if (fallbackElement?.includes('Terra')) return 'earth';
  if (fallbackElement?.includes('Fulmine')) return 'lightning';
  return 'wind';
}

export function inferWeaponVfx(player: Player, distM: number): VfxKind {
  const der = getDerivedStats(player);
  const w = der.eqWeapons[0];
  if (!w) return 'tai';
  if (distM > 2 && w.maxRange > 2) return 'kunai';
  if (['wep_tanto', 'wep_katana', 'wep_kubikiribocho', 'wep_samehada'].includes(w.id)) return 'slash';
  if (w.id === 'wep_raijin') return 'lightning';
  if (w.id === 'wep_fan') return 'wind';
  return 'slash';
}

export function createInitialCombatState(): CombatState {
  return {
    active: false,
    phase: 'stage',
    round: 1,
    turnOrder: [],
    turnIndex: 0,
    turnBudget: createFreshTurnBudget(),
    pendingReaction: null,
    stageIndex: 0,
    dialogueTurns: 0,
    rankKey: 'D',
    nextRank: null,
    missionData: null,
    playerPos: { ...PLAYER_SPAWN },
    playerLastPath: [],
    obstacles: ARENA_OBSTACLES.map((o) => ({ ...o })),
    enemies: [],
    effects: [],
    persistentVfx: [],
    concentration: null,
    maintenance: null,
    thrownKunai: [],
    playerKunaiAmmo: 4,
    cooldowns: {},
    logs: [],
    lootSummary: null,
  };
}

export function startMission(player: Player, rankKey: string): CombatState {
  const obstacles = ARENA_OBSTACLES.map((o) => ({ ...o }));
  const missionData = buildMissionData(rankKey, player.level, (count) => pickEnemySpawns(count, obstacles));
  const firstStage = missionData.stages[0];

  const logs: CombatLogEntry[] = [
    {
      id: uid('log'),
      kind: 'narrative',
      title: missionData.title,
      body: `Committente: ${missionData.client} · Partenza: ${missionData.startLocation}`,
    },
    {
      id: uid('log'),
      kind: 'narrative',
      title: `Tappa 1 — ${firstStage.location}`,
      body: firstStage.desc,
    },
  ];
  if (firstStage.type === 'dialogue' && firstStage.npcName && firstStage.npcOpening) {
    logs.push({
      id: uid('log'),
      kind: 'dialogue',
      title: firstStage.npcName,
      body: firstStage.npcOpening,
    });
  } else if (firstStage.type === 'skill_check') {
    logs.push({
      id: uid('log'),
      kind: 'system',
      title: `Prova d20: ${firstStage.statLabel} (CD ${firstStage.dc})`,
      body: 'Puoi attivare una tecnica di esplorazione e poi procedere con la prova.',
    });
  }

  return {
    active: true,
    phase: 'stage',
    round: 1,
    turnOrder: [],
    turnIndex: 0,
    turnBudget: createFreshTurnBudget(),
    pendingReaction: null,
    stageIndex: 0,
    dialogueTurns: 0,
    rankKey,
    nextRank: missionData.nextRank || null,
    missionData,
    playerPos: { ...PLAYER_SPAWN },
    playerLastPath: [],
    obstacles,
    enemies: missionData.enemies.map((e) => ({ ...e, lastPath: [], cooldowns: {} })),
    effects: [],
    persistentVfx: [],
    concentration: null,
    maintenance: null,
    thrownKunai: [],
    playerKunaiAmmo: (player.backpack?.kunai || 0) + 4,
    cooldowns: {},
    logs,
    lootSummary: null,
  };
}

export interface TurnResolutionResult {
  player: Player;
  state: CombatState;
  popups: FloatingText[];
  vfx: CombatVfx[];
  events: PlaybackEvent[];
  leveledUp: boolean;
  error?: string;
}

export function applyGainExp(player: Player, amount: number): { player: Player; leveledUp: boolean } {
  const next = { ...player };
  next.exp += amount;
  let leveledUp = false;
  while (next.exp >= next.nextExp) {
    next.exp -= next.nextExp;
    next.level += 1;
    next.freePoints += 4;
    const eff = getEffectiveStats(next);
    next.maxHp = computeMaxHp(eff.cos, next.level);
    next.maxChakra = computeMaxChakra(eff.nin, eff.gen, next.level);
    next.hp = next.maxHp;
    next.chakra = next.maxChakra;
    next.nextExp = getExpForLevel(next.level);
    leveledUp = true;
  }
  return { player: next, leveledUp };
}

function rollMissionLoot(player: Player, state: CombatState): { player: Player; note: string | null } {
  const mData = state.missionData;
  if (!mData || mData.lessonStep) return { player, note: null };
  const stars = mData.difficultyStars || 2;
  const dropChance = Math.min(0.65, 0.22 + stars * 0.08);
  if (Math.random() > dropChance) return { player, note: null };

  const tier = stars >= 5 && Math.random() < 0.25 ? 'Leggendaria' : stars >= 3 ? 'Rara' : 'Comune';
  const pool = [...ARMOR_CATALOG.filter((a) => a.cost > 0), ...WEAPON_CATALOG].filter((i) => i.minLvl <= player.level + 2);
  if (pool.length === 0) return { player, note: null };
  const picked = pool[Math.floor(Math.random() * pool.length)];
  const bonuses = tier === 'Comune' ? null : rollDropStatBonuses(tier);
  const inst = makeGearInstance(picked.id, bonuses);
  const next = {
    ...player,
    gearStorage: [...player.gearStorage, inst],
  };
  const bonusStr = formatStatBonuses(inst.statBonuses);
  return {
    player: next,
    note: `Bottino inviato al Deposito: ${picked.name}${bonusStr ? ` (${bonusStr})` : ''}`,
  };
}

function finalizeIfEnded(player: Player, state: CombatState): { player: Player; state: CombatState; ended: boolean; leveledUp: boolean } {
  if (player.hp <= 0) {
    const fee = Math.floor((player.ryo || 0) * 0.15);
    const nextPlayer: Player = {
      ...player,
      ryo: Math.max(0, (player.ryo || 0) - fee),
      hp: Math.min(player.maxHp, 15),
      chakra: Math.min(player.maxChakra, 15),
    };
    const nextState: CombatState = {
      ...state,
      active: false,
      phase: 'failed',
      concentration: null,
      maintenance: null,
      pendingReaction: null,
      logs: [
        ...state.logs,
        {
          id: uid('log'),
          kind: 'defeat',
          title: 'Missione Fallita',
          body: `Sei stato soccorso all'ospedale del villaggio (-${fee} Ryo). Torna al villaggio per riposare.`,
        },
      ],
    };
    playSfx('defeat');
    return { player: nextPlayer, state: nextState, ended: true, leveledUp: false };
  }

  if (state.enemies.filter((e) => e.hp > 0).length === 0) {
    const mData = state.missionData;
    const ryoWon = mData?.rewardRyo || 95;
    const expWon = mData?.rewardExp || 65;
    const recoveredKunai = state.thrownKunai.length;

    let nextPlayer: Player = {
      ...player,
      chakra: player.maxChakra,
      ryo: player.ryo + ryoWon,
      backpack: { ...player.backpack },
      jutsus: [...player.jutsus],
      jutsuLevels: { ...player.jutsuLevels },
      competences: [...player.competences],
    };

    if (recoveredKunai > 0) {
      nextPlayer.backpack.kunai = (nextPlayer.backpack.kunai || 0) + recoveredKunai;
    }
    if (state.nextRank) {
      const promoPts = RANK_PROMOTION_POINTS[state.nextRank] || 4;
      nextPlayer.rank = state.nextRank;
      nextPlayer.freePoints += promoPts;
    }
    if (mData?.lessonStep) {
      nextPlayer.academyProgress = Math.max(nextPlayer.academyProgress || 0, mData.lessonStep);
      (mData.freeJutsus || []).forEach((jId) => {
        if (!nextPlayer.jutsus.includes(jId)) nextPlayer.jutsus.push(jId);
        if (!nextPlayer.jutsuLevels[jId]) nextPlayer.jutsuLevels[jId] = 1;
      });
      if (mData.freeComp && !nextPlayer.competences.includes(mData.freeComp)) {
        nextPlayer.competences.push(mData.freeComp);
      }
      if (mData.bonusStatPoint) {
        nextPlayer.freePoints += mData.bonusStatPoint;
      }
    }

    const lootRes = rollMissionLoot(nextPlayer, state);
    nextPlayer = lootRes.player;
    const expRes = applyGainExp(nextPlayer, expWon);
    nextPlayer = expRes.player;

    const parts = [`+${ryoWon} Ryo`, `+${expWon} EXP`];
    if (recoveredKunai > 0) parts.push(`Recuperati ${recoveredKunai} Kunai`);
    if (state.nextRank) {
      const promoPts = RANK_PROMOTION_POINTS[state.nextRank] || 4;
      parts.push(`Promosso a ${state.nextRank} (+${promoPts} punti statistica e +1 nuovo elemento Chakra da sbloccare in Allenamento)`);
    }
    if (lootRes.note) parts.push(lootRes.note);
    if (expRes.leveledUp) parts.push(`Livello ${nextPlayer.level} (+4 punti)`);

    const nextState: CombatState = {
      ...state,
      active: false,
      phase: 'victory',
      concentration: null,
      maintenance: null,
      pendingReaction: null,
      thrownKunai: [],
      lootSummary: lootRes.note,
      logs: [
        ...state.logs,
        {
          id: uid('log'),
          kind: 'victory',
          title: 'Obiettivo Raggiunto',
          body: parts.join(' · '),
        },
      ],
    };
    playSfx(expRes.leveledUp ? 'levelUp' : 'victory');
    return { player: nextPlayer, state: nextState, ended: true, leveledUp: expRes.leveledUp };
  }

  return { player, state, ended: false, leveledUp: false };
}

function advanceStage(player: Player, state: CombatState): CombatState {
  const mData = state.missionData;
  if (!mData) return state;
  const nextIndex = state.stageIndex + 1;
  if (nextIndex < mData.stages.length) {
    const nextSt = mData.stages[nextIndex];
    const extra: CombatLogEntry[] = [
      {
        id: uid('log'),
        kind: 'narrative',
        title: `Tappa ${nextIndex + 1} — ${nextSt.location}`,
        body: nextSt.desc,
      },
    ];
    if (nextSt.type === 'dialogue' && nextSt.npcName && nextSt.npcOpening) {
      extra.push({ id: uid('log'), kind: 'dialogue', title: nextSt.npcName, body: nextSt.npcOpening });
    } else if (nextSt.type === 'skill_check') {
      extra.push({
        id: uid('log'),
        kind: 'system',
        title: `Prova d20: ${nextSt.statLabel} (CD ${nextSt.dc})`,
        body: 'Scegli una tecnica di esplorazione opzionale e premi Prosegui.',
      });
    }
    return {
      ...state,
      stageIndex: nextIndex,
      dialogueTurns: 0,
      logs: [...state.logs, ...extra],
    };
  }

  const order = rollInitiative(player, state.enemies);
  return {
    ...state,
    phase: 'combat',
    stageIndex: nextIndex,
    dialogueTurns: 0,
    turnOrder: order,
    turnIndex: 0,
    turnBudget: createFreshTurnBudget(),
    round: 1,
    logs: [
      ...state.logs,
      makeLog(
        'system',
        'turn',
        1,
        [
          { text: 'Inizio scontro a ', tone: 'muted' },
          { text: mData.combatLocation, bold: true, tone: 'gold' },
          { text: ' · Ordine: ', tone: 'muted' },
          ...order.flatMap((t, i): LogSegment[] => [
            { text: t.name, bold: true, tone: t.side === 'player' ? 'actor' : 'dmg' },
            { text: ` (${t.init})${i < order.length - 1 ? ' → ' : ''}`, tone: 'muted' },
          ]),
        ],
        `Scontro — ${mData.combatLocation}`
      ),
    ],
  };
}

export function resolveStageStep(
  player: Player,
  state: CombatState,
  opts: { topic?: 'ask' | 'persuade' | 'threaten'; actionText?: string; utilityJutsuId?: string }
): TurnResolutionResult {
  const mData = state.missionData;
  if (!mData) return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  const st = mData.stages[state.stageIndex];
  const allJ = getAvailableJutsusForPlayer(player);
  const utilObj =
    opts.utilityJutsuId && opts.utilityJutsuId !== 'none'
      ? allJ.find((j) => j.id === opts.utilityJutsuId && j.utility)
      : null;

  let nextPlayer = { ...player };
  if (utilObj) {
    if (nextPlayer.chakra < utilObj.chakra) {
      return {
        player,
        state,
        popups: [],
        vfx: [],
        events: [],
        leveledUp: false,
        error: `Chakra insufficiente (servono ${utilObj.chakra} CP).`,
      };
    }
    nextPlayer.chakra -= utilObj.chakra;
    playSfx('jutsu');
  } else {
    playSfx('click');
  }

  let nextState: CombatState = {
    ...state,
    enemies: state.enemies.map((e) => ({ ...e })),
    effects: [...state.effects],
    logs: [...state.logs],
  };

  const labelText =
    opts.actionText?.trim() ||
    (opts.topic === 'persuade'
      ? 'Cerco di persuadere con calma.'
      : opts.topic === 'threaten'
      ? 'Avanzo una minaccia decisa.'
      : utilObj
      ? `Attivo ${utilObj.name}`
      : 'Chiedo informazioni e proseguo.');

  nextState.logs.push({
    id: uid('log'),
    kind: 'player',
    title: nextPlayer.name,
    body: utilObj ? `${labelText} [${utilObj.name}]` : labelText,
  });

  if (st.type === 'dialogue' && st.npcTopics) {
    const lower = labelText.toLowerCase();
    const topic: 'ask' | 'persuade' | 'threaten' =
      opts.topic ||
      (utilObj?.utilityTag === 'deception' || /(persuad|convinc|aiut|ryo|offr|pace|ragion|fid|diplom|trasform)/.test(lower)
        ? 'persuade'
        : /(minacc|uccid|attacc|spad|kunai|forza|pagherai|guai)/.test(lower)
        ? 'threaten'
        : 'ask');

    nextState.dialogueTurns += 1;
    nextState.logs.push({
      id: uid('log'),
      kind: 'dialogue',
      title: st.npcName || 'Interlocutore',
      body: st.npcTopics[topic],
    });
    if (topic === 'persuade' && nextState.enemies[0]) {
      const res = applyNonStacking(nextState.effects, 'enemy', nextState.enemies[0].id, 'exposed', 2, 2);
      nextState.effects = res.next;
    }
    if (
      mData.lessonStep ||
      topic === 'threaten' ||
      nextState.dialogueTurns >= 2 ||
      /(sì|si|chiaro|capito|pronto|ok|certo|prosegu|avanti)/.test(lower)
    ) {
      nextState = advanceStage(nextPlayer, nextState);
    }
    return { player: nextPlayer, state: nextState, popups: [], vfx: [], events: [], leveledUp: false };
  }

  if (st.type === 'skill_check' && st.stat && st.dc) {
    const eff = getEffectiveStats(nextPlayer);
    const mod = getStatMod(eff[st.stat]);
    const uBon = utilObj ? utilObj.utilityBonus || 2 : 0;
    const d20 = Math.floor(Math.random() * 20) + 1;
    const tot = d20 + mod + uBon;
    if (tot >= st.dc) {
      nextState.logs.push({
        id: uid('log'),
        kind: 'system',
        title: `Prova ${st.statLabel} superata (${d20}+${mod}${uBon ? `+${uBon}` : ''}=${tot} vs CD ${st.dc})`,
        body: st.successText || 'Prova riuscita.',
      });
      if (st.stealthDamage && nextState.enemies[0]) {
        nextState.enemies[0].hp = Math.max(15, nextState.enemies[0].hp - st.stealthDamage);
      }
      playSfx('heal');
    } else {
      nextState.logs.push({
        id: uid('log'),
        kind: 'system',
        title: `Prova ${st.statLabel} fallita (${d20}+${mod}${uBon ? `+${uBon}` : ''}=${tot} vs CD ${st.dc})`,
        body: st.failText || 'Prova fallita.',
      });
      if (st.stat === 'cos' || st.stat === 'agi') {
        nextPlayer.hp = Math.max(10, nextPlayer.hp - 15);
      }
      playSfx('hit');
    }
    nextState = advanceStage(nextPlayer, nextState);
    return { player: nextPlayer, state: nextState, popups: [], vfx: [], events: [], leveledUp: false };
  }

  nextState = advanceStage(nextPlayer, nextState);
  return { player: nextPlayer, state: nextState, popups: [], vfx: [], events: [], leveledUp: false };
}

function checkConcentrationMaintain(
  effects: ActiveEffect[],
  concentration: CombatState['concentration'],
  enemies: Enemy[],
  player: Player,
  unitName: string,
  side: 'player' | 'enemy',
  targetId: string,
  dmgTaken: number
): { effects: ActiveEffect[]; concentration: CombatState['concentration']; message: string } {
  if (side === 'player' && concentration) {
    const live = getLiveCombatStats('player', effects, player);
    const dc = Math.max(10, Math.floor(dmgTaken / 2));
    const tot = Math.floor(Math.random() * 20) + 1 + live.saveCos;
    if (tot >= dc) {
      return {
        effects,
        concentration,
        message: `${unitName} mantiene la concentrazione su ${concentration.name} (${tot} vs CD ${dc}).`,
      };
    }
    return {
      effects: effects.filter((e) => e.name !== concentration.name),
      concentration: null,
      message: `Concentrazione spezzata! ${unitName} perde ${concentration.name} (${tot} vs CD ${dc}).`,
    };
  }
  if (side === 'enemy') {
    const enConc = effects.find((e) => e.target === 'enemy' && e.targetId === targetId && e.concentration);
    if (enConc) {
      const enObj = enemies.find((e) => e.id === targetId);
      if (enObj) {
        const liveEn = getLiveCombatStats('enemy', effects, player, { enemyObj: enObj });
        const dc = Math.max(10, Math.floor(dmgTaken / 2));
        if (Math.floor(Math.random() * 20) + 1 + liveEn.saveCos >= dc) {
          return {
            effects,
            concentration,
            message: `${unitName} mantiene salda la concentrazione su ${enConc.name}.`,
          };
        }
        return {
          effects: effects.filter((e) => e.id !== enConc.id),
          concentration,
          message: `Concentrazione spezzata! ${unitName} perde ${enConc.name}.`,
        };
      }
    }
  }
  return { effects, concentration, message: '' };
}

function findKawarimiTile(
  origin: GridPos,
  attacker: GridPos,
  obstacles: ArenaObstacle[],
  enemies: Enemy[]
): GridPos | null {
  const candidates: GridPos[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = origin.x + dx;
      const ny = origin.y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID_COLS || ny >= GRID_ROWS) continue;
      if (obstacles.some((o) => o.x === nx && o.y === ny)) continue;
      if (enemies.some((e) => e.hp > 0 && e.gx === nx && e.gy === ny)) continue;
      candidates.push({ x: nx, y: ny });
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const da = Math.hypot(a.x - attacker.x, a.y - attacker.y);
    const db = Math.hypot(b.x - attacker.x, b.y - attacker.y);
    return db - da;
  });
  return candidates[0];
}

function resolveEnemyAttackHit(
  player: Player,
  state: CombatState,
  en: Enemy,
  chosenJ: JutsuDef | null,
  atkName: string,
  chosenReactId: string | null,
  logs: CombatLogEntry[],
  popups: FloatingText[],
  vfx?: CombatVfx[]
): { player: Player; state: CombatState } {
  let nextPlayer = { ...player };
  let nextEffects = [...state.effects];
  let nextPersistentVfx: PersistentVfx[] = [...(state.persistentVfx || [])];
  let nextConc = state.concentration;
  let nextCd = { ...state.cooldowns };
  let nextPlayerPos = state.playerPos;
  let nextPlayerLastPath = state.playerLastPath;
  let nextTurnBudget = { ...state.turnBudget };

  if (chosenReactId && chosenReactId !== 'none') {
    const allJ = getAvailableJutsusForPlayer(nextPlayer);
    const rObj = allJ.find((j) => j.id === chosenReactId);
    if (rObj) {
      const effStats = getEffectiveStats(nextPlayer);
      const rInfo = getJutsuStats(rObj, effStats, nextPlayer.jutsuLevels);
      nextPlayer.chakra = Math.max(0, nextPlayer.chakra - rInfo.finalChakra);
      nextCd[rObj.id] = rInfo.finalCd + 1;
      const borrowedPa = rInfo.finalPa || 2;
      nextTurnBudget = {
        ...nextTurnBudget,
        paDebtNextTurn: Math.min(BASE_PA, nextTurnBudget.paDebtNextTurn + borrowedPa),
        usedReactionThisRound: true,
      };

      const atkEl = chosenJ?.reqElement || (chosenJ && chosenJ.type === 'nin' ? en.element : undefined);
      const elemBonus = rObj.reqElement && atkEl && hasElementAdvantage(rObj.reqElement, atkEl) ? 1 : 0;
      const totalDefBonus = rInfo.finalBonusVal + elemBonus;
      const defStat = rObj.bonusStat || 'defAll';
      const defLabel =
        defStat === 'defTai'
          ? `+${totalDefBonus * 5}% Res. Fisica`
          : `+${totalDefBonus * 4}% Res. Fisica / +${totalDefBonus * 3}% Res. Elem.`;

      nextEffects.push({
        id: uid('eff'),
        target: 'player',
        targetId: 'player',
        name: rObj.name,
        stat: defStat,
        potency: totalDefBonus,
        rounds: rInfo.finalDuration,
        isReaction: true,
      });

      if (rObj.id === 'el_water_wall' || rObj.id === 'el_earth_wall') {
        const wallKind = rObj.id === 'el_earth_wall' ? 'earth_wall' : 'water_wall';
        vfx?.push({
          id: uid('vfx'),
          kind: wallKind,
          from: state.playerPos,
          to: state.playerPos,
          facingFrom: { x: en.gx, y: en.gy },
          durationTurns: rInfo.finalDuration,
        });
        nextPersistentVfx = nextPersistentVfx.filter(
          (pv) => !(pv.kind === wallKind && pv.targetSide === 'player')
        );
        nextPersistentVfx.push({
          id: uid('pvfx'),
          kind: wallKind,
          anchor: { ...state.playerPos },
          targetSide: 'player',
          targetId: 'player',
          facingFrom: { x: en.gx, y: en.gy },
          rounds: rInfo.finalDuration,
          startedAt: Date.now(),
        });
      }

      let teleported = false;
      if (rObj.id === 'kawarimi') {
        const dest = findKawarimiTile(state.playerPos, { x: en.gx, y: en.gy }, state.obstacles, state.enemies);
        if (dest) {
          teleported = true;
          nextPlayerLastPath = [state.playerPos, dest];
          nextPlayerPos = dest;
          vfx?.push({ id: uid('vfx'), kind: 'smoke', from: state.playerPos, to: state.playerPos });
          vfx?.push({ id: uid('vfx'), kind: 'smoke', from: dest, to: dest });
          popups.push({ id: uid('pop'), x: dest.x, y: dest.y, text: 'Sostituzione 1c', tone: 'status' });
        }
      }

      const logSegs: LogSegment[] = [
        { text: nextPlayer.name, bold: true, tone: 'actor' },
        { text: ' attiva la reazione ' },
        { text: rObj.name, bold: true, tone: 'action' },
        { text: ` (${defLabel}`, tone: 'heal' },
      ];
      if (elemBonus > 0) logSegs.push({ text: ' · Bonus elementale', bold: true, tone: 'heal' });
      if (teleported) logSegs.push({ text: ' · spostamento 1c', bold: true, tone: 'move' });
      logSegs.push(
        { text: ', ', tone: 'heal' },
        { text: `-${borrowedPa} PA al prossimo turno`, bold: true, tone: 'status' },
        { text: ', ', tone: 'muted' },
        { text: `-${rInfo.finalChakra} PC`, bold: true, tone: 'cp' },
        { text: ').' }
      );
      logs.push(makeLog('player', 'reaction', state.round, logSegs));
      popups.push({ id: uid('pop'), x: nextPlayerPos.x, y: nextPlayerPos.y, text: `-${borrowedPa} PA (prox)`, tone: 'status' });
      playSfx('jutsu');
    }
  }

  nextEffects = syncGlyphAuras(nextEffects, state.glyphs, nextPlayerPos, state.enemies);

  const liveEn = getLiveCombatStats('enemy', nextEffects, nextPlayer, { enemyObj: en });
  const liveP = getLiveCombatStats('player', nextEffects, nextPlayer);
  const atkType = chosenJ ? chosenJ.type : 'tai';
  const atkEl = chosenJ?.reqElement || (chosenJ && chosenJ.type === 'nin' ? en.element : undefined);
  const isCrit = Math.random() * 100 < liveEn.critPct;

  // Genjutsu rule: ZERO direct impact damage
  if (chosenJ && (chosenJ.category === 'debuff' || chosenJ.type === 'gen')) {
    const resistChance = chosenJ.type === 'gen' ? getControlResistChance(liveP.mentalRes, en.gen) : 0;
    const resisted = resistChance > 0 && Math.random() * 100 < resistChance;
    if (resisted) {
      popups.push({ id: uid('pop'), x: nextPlayerPos.x, y: nextPlayerPos.y, text: 'Resistito!', tone: 'status' });
      logs.push(
        makeLog('player', 'debuff', state.round, [
          { text: nextPlayer.name, bold: true, tone: 'actor' },
          { text: ' resiste a ' },
          { text: atkName, bold: true, tone: 'action' },
          { text: ` (Res. Mentale ${resistChance}%).`, tone: 'muted' },
        ])
      );
      playSfx('miss');
    } else {
      const stId: StatusId = chosenJ.statusId || (chosenJ.dotDmg ? 'burned' : 'exposed');
      const stObj = STATUS_CATALOG[stId];
      const dur = (chosenJ.duration || 2) + (isCrit ? 1 : 0);
      const dotBase = chosenJ.dotDmg ? Math.max(2, Math.round(chosenJ.dotDmg * (1 - Math.min(40, liveP.mentalRes) / 100))) : 0;
      const res = applyNonStacking(nextEffects, 'player', 'player', stId, isCrit ? 3 : 2, dur, dotBase);
      nextEffects = res.next;
      if (chosenJ.apLoss) {
        const room = Math.max(0, MAX_AP_LOSS_PER_TURN - nextTurnBudget.apLossTakenThisTurn);
        const appliedAp = Math.min(room, chosenJ.apLoss);
        if (appliedAp > 0) {
          nextTurnBudget = { ...nextTurnBudget, apLossTakenThisTurn: nextTurnBudget.apLossTakenThisTurn + appliedAp };
          nextEffects = applyNonStacking(nextEffects, 'player', 'player', 'ap_debt', appliedAp, 1).next;
          popups.push({ id: uid('pop'), x: nextPlayerPos.x, y: nextPlayerPos.y, text: `-${appliedAp} PA`, tone: 'status' });
        }
      }
      if (chosenJ.pmLoss) {
        const room = Math.max(0, MAX_PM_LOSS_PER_TURN - nextTurnBudget.pmLossTakenThisTurn);
        const appliedPm = Math.min(room, chosenJ.pmLoss);
        if (appliedPm > 0) {
          nextTurnBudget = { ...nextTurnBudget, pmLossTakenThisTurn: nextTurnBudget.pmLossTakenThisTurn + appliedPm };
          nextEffects = applyNonStacking(nextEffects, 'player', 'player', 'pm_reduced', appliedPm, 2).next;
          popups.push({ id: uid('pop'), x: nextPlayerPos.x, y: nextPlayerPos.y, text: `-${appliedPm} PM`, tone: 'status' });
        }
      }
      logs.push(
        makeLog('enemy', 'debuff', state.round, [
          { text: en.name, bold: true, tone: 'dmg' },
          { text: ' colpisce con ' },
          { text: atkName, bold: true, tone: 'action' },
          { text: isCrit ? ' (CRITICO) ' : ': ' },
          { text: 'applica ' },
          { text: stObj.name, bold: true, tone: 'status' },
          { text: ` (${dur}t)`, tone: 'muted' },
        ])
      );
      popups.push({
        id: uid('pop'),
        x: nextPlayerPos.x,
        y: nextPlayerPos.y,
        text: isCrit ? `CRIT ${stObj.short}` : stObj.short,
        tone: isCrit ? 'crit' : 'status',
      });
      playSfx(isCrit ? 'crit' : 'hit');
    }
  } else {
    const baseAtk = chosenJ ? (chosenJ.baseDmg || Math.max(6, Math.round(en.atk * 1.15))) : Math.max(5, Math.round(en.atk));
    const offStat = atkType === 'nin' ? en.nin : atkType === 'tai' ? en.tai : en.mnd;
    const affPct = getEffectiveAffinityPct(liveEn, atkType, atkEl);
    const resPct = getEffectiveResistancePct(liveP, atkType, atkEl);
    const dmg = computeFinalDamage({
      baseDmg: baseAtk,
      offStat,
      affinityPct: affPct,
      resistPct: resPct,
      isCrit,
    });
    nextPlayer.hp = Math.max(0, nextPlayer.hp - dmg);
    const concRes = checkConcentrationMaintain(
      nextEffects,
      nextConc,
      state.enemies,
      nextPlayer,
      nextPlayer.name,
      'player',
      'player',
      dmg
    );
    nextEffects = concRes.effects;
    const prevConc = nextConc;
    nextConc = concRes.concentration;
    if (prevConc && !nextConc) {
      const removedConc = nextPersistentVfx.filter((pv) => pv.maintId === prevConc.id);
      nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.maintId !== prevConc.id);
      if (vfx) pushPersistentEndVfx(removedConc, state.enemies, nextPlayerPos, vfx);
    }
    const segs: LogSegment[] = [
      { text: en.name, bold: true, tone: 'dmg' },
      { text: ' usa ' },
      { text: atkName, bold: true, tone: 'action' },
      { text: ' su ' },
      { text: nextPlayer.name, bold: true, tone: 'actor' },
      { text: ': ' },
      { text: isCrit ? `CRITICO -${dmg} PV` : `-${dmg} PV`, bold: true, tone: 'dmg' },
      { text: ` (-${resPct}% ${atkEl ? `Res. ${atkEl}` : 'Res. Fisica'})`, tone: 'muted' },
    ];
    logs.push(makeLog('enemy', chosenJ ? 'jutsu' : 'attack', state.round, segs));
    if (chosenJ?.statusChance) {
      const stObj = STATUS_CATALOG[chosenJ.statusChance];
      const dur = (chosenJ.duration || 2) + (isCrit ? 1 : 0);
      const dotBase = chosenJ.dotDmg ? Math.round(chosenJ.dotDmg * (isCrit ? 1.25 : 1)) : 4;
      const stRes = applyNonStacking(nextEffects, 'player', 'player', chosenJ.statusChance, isCrit ? 3 : 2, dur, dotBase);
      nextEffects = stRes.next;
      if (stRes.applied) {
        logs.push(
          makeLog('enemy', 'debuff', state.round, [
            { text: nextPlayer.name, bold: true, tone: 'actor' },
            { text: ' subisce ' },
            { text: stObj.name, bold: true, tone: 'status' },
            { text: ` (${dur}t).`, tone: 'muted' },
          ])
        );
      }
    }
    if (chosenJ?.apLoss) {
      const room = Math.max(0, MAX_AP_LOSS_PER_TURN - nextTurnBudget.apLossTakenThisTurn);
      const appliedAp = Math.min(room, chosenJ.apLoss);
      if (appliedAp > 0) {
        nextTurnBudget = { ...nextTurnBudget, apLossTakenThisTurn: nextTurnBudget.apLossTakenThisTurn + appliedAp };
        nextEffects = applyNonStacking(nextEffects, 'player', 'player', 'ap_debt', appliedAp, 1).next;
        popups.push({ id: uid('pop'), x: nextPlayerPos.x, y: nextPlayerPos.y, text: `-${appliedAp} PA`, tone: 'status' });
      }
    }
    if (chosenJ?.pmLoss) {
      const room = Math.max(0, MAX_PM_LOSS_PER_TURN - nextTurnBudget.pmLossTakenThisTurn);
      const appliedPm = Math.min(room, chosenJ.pmLoss);
      if (appliedPm > 0) {
        nextTurnBudget = { ...nextTurnBudget, pmLossTakenThisTurn: nextTurnBudget.pmLossTakenThisTurn + appliedPm };
        nextEffects = applyNonStacking(nextEffects, 'player', 'player', 'pm_reduced', appliedPm, 2).next;
        popups.push({ id: uid('pop'), x: nextPlayerPos.x, y: nextPlayerPos.y, text: `-${appliedPm} PM`, tone: 'status' });
      }
    }
    if (concRes.message) {
      logs.push(
        makeLog('system', 'debuff', state.round, [
          { text: concRes.message, tone: concRes.concentration ? 'muted' : 'status', bold: !concRes.concentration },
        ])
      );
    }
    popups.push({
      id: uid('pop'),
      x: nextPlayerPos.x,
      y: nextPlayerPos.y,
      text: isCrit ? `CRIT -${dmg}` : `-${dmg}`,
      tone: isCrit ? 'crit' : 'damage',
    });
    playSfx(isCrit ? 'crit' : 'hit');
  }

  return {
    player: nextPlayer,
    state: {
      ...state,
      playerPos: nextPlayerPos,
      playerLastPath: nextPlayerLastPath,
      effects: nextEffects,
      persistentVfx: nextPersistentVfx,
      concentration: nextConc,
      cooldowns: nextCd,
      turnBudget: nextTurnBudget,
    },
  };
}

function finishEnemyPhase(
  player: Player,
  state: CombatState,
  enemyLogs: CombatLogEntry[],
  popups: FloatingText[],
  vfx: CombatVfx[],
  events: PlaybackEvent[]
): TurnResolutionResult {
  let nextPlayer = { ...player };
  const nextEnemies = state.enemies.map((e) => ({ ...e }));

  // Burn DoT, Zone Glyph DoT & Byakugo regen
  state.effects.forEach((ef) => {
    if (ef.isZoneAura && ef.dotDmg && ef.dotDmg > 0) {
      const dot = ef.dotDmg;
      if (ef.target === 'enemy') {
        const en = nextEnemies.find((x) => x.id === ef.targetId && x.hp > 0);
        if (en) {
          en.hp = Math.max(0, en.hp - dot);
          enemyLogs.push(
            makeLog('system', 'dot', state.round, [
              { text: `${ef.name || 'Glifo'}: `, bold: true, tone: 'status' },
              { text: en.name, bold: true, tone: 'dmg' },
              { text: ' subisce ' },
              { text: `-${dot} PV`, bold: true, tone: 'dmg' },
              { text: '.' },
            ])
          );
          popups.push({ id: uid('pop'), x: en.gx, y: en.gy, text: `-${dot}`, tone: 'damage' });
          vfx.push({ id: uid('vfx'), kind: 'fire', from: { x: en.gx, y: en.gy }, to: { x: en.gx, y: en.gy } });
        }
      } else if (ef.target === 'player' && nextPlayer.hp > 0) {
        nextPlayer.hp = Math.max(0, nextPlayer.hp - dot);
        enemyLogs.push(
          makeLog('system', 'dot', state.round, [
            { text: `${ef.name || 'Glifo'}: `, bold: true, tone: 'status' },
            { text: nextPlayer.name, bold: true, tone: 'actor' },
            { text: ' subisce ' },
            { text: `-${dot} PV`, bold: true, tone: 'dmg' },
            { text: '.' },
          ])
        );
        popups.push({ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: `-${dot}`, tone: 'damage' });
        vfx.push({ id: uid('vfx'), kind: 'fire', from: state.playerPos, to: state.playerPos });
      }
      return;
    }
    if (ef.statusId === 'burned') {
      const dot = ef.dotDmg || 8;
      if (ef.target === 'enemy') {
        const en = nextEnemies.find((x) => x.id === ef.targetId && x.hp > 0);
        if (en) {
          en.hp = Math.max(0, en.hp - dot);
          enemyLogs.push(
            makeLog('system', 'dot', state.round, [
              { text: 'Ustione: ', bold: true, tone: 'status' },
              { text: en.name, bold: true, tone: 'dmg' },
              { text: ' subisce ' },
              { text: `-${dot} PV`, bold: true, tone: 'dmg' },
              { text: '.' },
            ])
          );
          popups.push({ id: uid('pop'), x: en.gx, y: en.gy, text: `-${dot}`, tone: 'damage' });
          vfx.push({ id: uid('vfx'), kind: 'fire', from: { x: en.gx, y: en.gy }, to: { x: en.gx, y: en.gy } });
        }
      } else if (ef.target === 'player' && nextPlayer.hp > 0) {
        nextPlayer.hp = Math.max(0, nextPlayer.hp - dot);
        enemyLogs.push(
          makeLog('system', 'dot', state.round, [
            { text: 'Ustione: ', bold: true, tone: 'status' },
            { text: nextPlayer.name, bold: true, tone: 'actor' },
            { text: ' subisce ' },
            { text: `-${dot} PV`, bold: true, tone: 'dmg' },
            { text: '.' },
          ])
        );
        popups.push({ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: `-${dot}`, tone: 'damage' });
        vfx.push({ id: uid('vfx'), kind: 'fire', from: state.playerPos, to: state.playerPos });
      }
    }
    if (ef.target === 'player' && ef.stat === 'byakugo' && nextPlayer.hp > 0) {
      const regen = ef.potency >= 3 ? 9 : 6;
      nextPlayer.hp = Math.min(nextPlayer.maxHp, nextPlayer.hp + regen);
      enemyLogs.push(
        makeLog('player', 'heal', state.round, [
          { text: 'Sigillo del Centinaio', bold: true, tone: 'action' },
          { text: ' cura ' },
          { text: nextPlayer.name, bold: true, tone: 'actor' },
          { text: ' di ' },
          { text: `+${regen} PV`, bold: true, tone: 'heal' },
          { text: '.' },
        ])
      );
      popups.push({ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: `+${regen}`, tone: 'heal' });
      vfx.push({ id: uid('vfx'), kind: 'heal', from: state.playerPos, to: state.playerPos });
    }
  });

  // Tick active glyphs
  const nextGlyphs = (state.glyphs || [])
    .map((g) => ({ ...g, rounds: g.rounds - 1 }))
    .filter((g) => g.rounds > 0);

  const nonZoneEffects = state.effects
    .filter((e) => !e.isZoneAura)
    .map((e) => ({ ...e, rounds: e.rounds - 1 }))
    .filter((e) => e.rounds > 0);
  const nextEffects = syncGlyphAuras(nonZoneEffects, nextGlyphs, state.playerPos, nextEnemies);

  const tickedPersistent = (state.persistentVfx || []).map((pv) => ({ ...pv, rounds: pv.rounds - 1 }));
  const removedExpired: PersistentVfx[] = [];
  const nextPersistentVfx = tickedPersistent.filter((pv) => {
    if (pv.rounds <= 0) {
      removedExpired.push(pv);
      return false;
    }
    if (pv.targetSide === 'enemy' && pv.targetId) {
      const alive = nextEnemies.some((e) => e.id === pv.targetId && e.hp > 0);
      if (!alive) removedExpired.push(pv);
      return alive;
    }
    return true;
  });

  let nextConc = state.concentration;
  let nextPersistentVfxSynced = nextPersistentVfx;
  if (nextConc) {
    const concId = nextConc.id;
    nextConc = { ...nextConc, rounds: nextConc.rounds - 1 };
    if (nextConc.rounds <= 0) {
      enemyLogs.push(
        makeLog('system', 'buff', state.round, [
          { text: 'Concentrazione su ', tone: 'muted' },
          { text: nextConc.name, bold: true, tone: 'gold' },
          { text: ' terminata.', tone: 'muted' },
        ])
      );
      const removedConc = nextPersistentVfxSynced.filter((pv) => pv.maintId === concId);
      nextPersistentVfxSynced = nextPersistentVfxSynced.filter((pv) => pv.maintId !== concId);
      removedExpired.push(...removedConc);
      nextConc = null;
    }
  }
  pushPersistentEndVfx(removedExpired, nextEnemies, state.playerPos, vfx, events);

  const nextRound = state.round + 1;
  const livePStart = getLiveCombatStats('player', nextEffects, nextPlayer);
  const totalDebt = Math.min(BASE_PA, (state.turnBudget.paDebtNextTurn || 0) + livePStart.apPenalty);
  const freshPmMax = Math.max(0, Math.round(livePStart.speed / CELL_METERS));
  const nextLogs = [
    ...state.logs,
    ...enemyLogs,
    makeLog('system', 'turn', nextRound, [
      { text: `Inizio Round ${nextRound} — turno di `, tone: 'muted' },
      { text: nextPlayer.name, bold: true, tone: 'actor' },
      ...(totalDebt > 0
        ? [{ text: ` (${BASE_PA - totalDebt}/${BASE_PA} PA · debito -${totalDebt} PA)`, bold: true, tone: 'status' as const }]
        : [{ text: ` (${BASE_PA} PA · ${freshPmMax} PM)`, tone: 'muted' as const }]),
    ]),
  ];

  // Reset per-turn enemy PA/PM counters
  nextEnemies.forEach((en) => {
    en.paLeft = BASE_PA;
    en.apLossTakenThisTurn = 0;
    en.pmLossTakenThisTurn = 0;
  });

  const nextState: CombatState = {
    ...state,
    enemies: nextEnemies,
    effects: nextEffects,
    glyphs: nextGlyphs,
    persistentVfx: nextPersistentVfxSynced,
    concentration: nextConc,
    cooldowns: tickCooldowns(state.cooldowns),
    round: nextRound,
    turnBudget: createFreshTurnBudget(totalDebt, freshPmMax),
    logs: nextLogs,
  };

  const endCheck = finalizeIfEnded(nextPlayer, nextState);
  return {
    player: endCheck.player,
    state: endCheck.state,
    popups,
    vfx,
    events,
    leveledUp: endCheck.leveledUp,
  };
}

function runEnemyPhase(
  player: Player,
  state: CombatState,
  resume?: { enemyIdx: number; chosenReactId: string; chosenJutsu: JutsuDef | null; atkName: string; lines: string[] },
  initialPopups: FloatingText[] = [],
  initialVfx: CombatVfx[] = []
): TurnResolutionResult {
  let nextPlayer = { ...player };
  const nextEnemies = state.enemies.map((e) => ({ ...e, cooldowns: { ...e.cooldowns } }));
  let nextEffects = [...state.effects];
  let nextPersistentVfx: PersistentVfx[] = [...(state.persistentVfx || [])];
  let nextMaint = state.maintenance;
  let nextConc = state.concentration;
  let nextCd = { ...state.cooldowns };
  let nextPlayerPos = state.playerPos;
  let nextPlayerLastPath = state.playerLastPath;
  const nextThrown = [...state.thrownKunai];
  const popups = [...initialPopups];
  const vfx = [...initialVfx];
  const events: PlaybackEvent[] = [];

  const aliveIndices = nextEnemies
    .map((e, idx) => (e.hp > 0 ? idx : -1))
    .filter((i) => i >= 0);

  const startPos = resume ? resume.enemyIdx : 0;
  const enemyLogs: CombatLogEntry[] = resume
    ? resume.lines.map((l) => makeLog('enemy', 'attack', state.round, [{ text: l }]))
    : [];

  for (let ai = startPos; ai < aliveIndices.length; ai++) {
    const en = nextEnemies[aliveIndices[ai]];

    // Tick enemy cooldowns & reset last-turn path trail
    en.cooldowns = tickCooldowns(en.cooldowns);
    en.lastPath = [];

    // Handle resuming after player's reaction choice
    if (resume && resume.enemyIdx === ai) {
      const atkVfx: CombatVfx = {
        id: uid('vfx'),
        kind: resume.chosenJutsu
          ? inferJutsuVfx(resume.chosenJutsu, en.element)
          : getGridDistanceMeters(nextPlayerPos, { x: en.gx, y: en.gy }) > 2
          ? 'kunai'
          : 'slash',
        from: { x: en.gx, y: en.gy },
        to: { ...nextPlayerPos },
      };
      const prevHp = nextPlayer.hp;
      const hitPopups: FloatingText[] = [];
      const extraVfx: CombatVfx[] = [];
      const hitRes = resolveEnemyAttackHit(
        nextPlayer,
        {
          ...state,
          playerPos: nextPlayerPos,
          playerLastPath: nextPlayerLastPath,
          enemies: nextEnemies,
          effects: nextEffects,
          persistentVfx: nextPersistentVfx,
          concentration: nextConc,
          cooldowns: nextCd,
        },
        en,
        resume.chosenJutsu,
        resume.atkName,
        resume.chosenReactId,
        enemyLogs,
        hitPopups,
        extraVfx
      );
      vfx.push(atkVfx, ...extraVfx);
      popups.push(...hitPopups);
      events.push({
        side: 'enemy',
        id: en.id,
        kind: resume.chosenJutsu ? 'cast' : 'attack',
        facingTarget: { ...nextPlayerPos },
        vfx: [atkVfx, ...extraVfx],
        popups: hitPopups,
      });
      if (hitRes.player.hp < prevHp) {
        events.push({ side: 'player', id: 'player', kind: 'hurt' });
      }
      nextPlayer = hitRes.player;
      nextPlayerPos = hitRes.state.playerPos;
      nextPlayerLastPath = hitRes.state.playerLastPath;
      nextEffects = hitRes.state.effects;
      nextPersistentVfx = hitRes.state.persistentVfx || nextPersistentVfx;
      nextConc = hitRes.state.concentration;
      nextCd = hitRes.state.cooldowns;
      state = { ...state, turnBudget: hitRes.state.turnBudget };
      resume = undefined;
      if (nextPlayer.hp <= 0) break;
      continue;
    }

    let liveEn = getLiveCombatStats('enemy', nextEffects, nextPlayer, { enemyObj: en });

    // Immobilized save check
    const immEff = nextEffects.find((e) => e.target === 'enemy' && e.targetId === en.id && e.statusId === 'immobilized');
    if (immEff) {
      const saveMod = immEff.saveStat === 'mnd' ? liveEn.saveMnd : liveEn.saveCos;
      if (Math.floor(Math.random() * 20) + 1 + saveMod >= (immEff.saveDc || 12)) {
        nextEffects = nextEffects.filter((e) => !(e.target === 'enemy' && e.targetId === en.id && e.statusId === 'immobilized'));
        const matchBreak = (pv: PersistentVfx) =>
          (pv.kind === 'water_prison' ||
            pv.kind === 'earth_pillars' ||
            pv.kind === 'gen_jubaku' ||
            pv.kind === 'gen_darkness') &&
          pv.targetSide === 'enemy' &&
          pv.targetId === en.id;
        const removedBreak = nextPersistentVfx.filter(matchBreak);
        nextPersistentVfx = nextPersistentVfx.filter((pv) => !matchBreak(pv));
        if (immEff.maintId && nextMaint?.id === immEff.maintId) {
          nextEffects = nextEffects.filter((e) => e.maintId !== immEff.maintId);
          removedBreak.push(...nextPersistentVfx.filter((pv) => pv.maintId === immEff.maintId));
          nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.maintId !== immEff.maintId);
          nextMaint = null;
        }
        pushPersistentEndVfx(removedBreak, nextEnemies, state.playerPos, vfx, events);
        enemyLogs.push(
          makeLog('enemy', 'debuff', state.round, [
            { text: en.name, bold: true, tone: 'dmg' },
            { text: ' spezza la presa e si libera!' },
          ])
        );
        liveEn = getLiveCombatStats('enemy', nextEffects, nextPlayer, { enemyObj: en });
      } else {
        enemyLogs.push(
          makeLog('enemy', 'debuff', state.round, [
            { text: en.name, bold: true, tone: 'dmg' },
            { text: ' resta ' },
            { text: 'Immobile', bold: true, tone: 'status' },
            { text: '.' },
          ])
        );
        continue;
      }
    }

    const usable = en.jutsus.filter((j) => !(en.cooldowns[j.id] > 0) && en.chakra >= j.chakra);
    const buffPool = usable.filter((j) => j.category === 'buff' || j.category === 'heal');
    let usedBonus = false;
    if (buffPool.length > 0 && Math.random() < (en.hp < en.maxHp * 0.65 ? 0.65 : 0.35)) {
      const bJ = buffPool.find((j) => j.category === 'heal' && en.hp < en.maxHp * 0.7) || buffPool[0];
      en.chakra -= bJ.chakra;
      en.cooldowns[bJ.id] = getJutsuCooldown(bJ) + 1;
      usedBonus = true;
      if (bJ.category === 'heal') {
        const healAmt = 24;
        en.hp = Math.min(en.maxHp, en.hp + healAmt);
        enemyLogs.push(
          makeLog('enemy', 'heal', state.round, [
            { text: en.name, bold: true, tone: 'dmg' },
            { text: ' usa ' },
            { text: bJ.name, bold: true, tone: 'action' },
            { text: ' (' },
            { text: `+${healAmt} HP`, bold: true, tone: 'heal' },
            { text: ').' },
          ])
        );
        const hPop: FloatingText = { id: uid('pop'), x: en.gx, y: en.gy, text: `+${healAmt}`, tone: 'heal' };
        const hVfx: CombatVfx = { id: uid('vfx'), kind: 'heal', from: { x: en.gx, y: en.gy }, to: { x: en.gx, y: en.gy } };
        popups.push(hPop);
        vfx.push(hVfx);
        events.push({ side: 'enemy', id: en.id, kind: 'heal', vfx: [hVfx], popups: [hPop] });
      } else {
        nextEffects.push({
          id: uid('eff'),
          target: 'enemy',
          targetId: en.id,
          name: bJ.name,
          stat: bJ.bonusStat,
          potency: bJ.bonusVal || 2,
          rounds: bJ.duration || 3,
          concentration: Boolean(bJ.concentration),
        });
        enemyLogs.push(
          makeLog('enemy', 'buff', state.round, [
            { text: en.name, bold: true, tone: 'dmg' },
            { text: ' attiva ' },
            { text: bJ.name, bold: true, tone: 'action' },
            { text: '.' },
          ])
        );
        const bVfx: CombatVfx = { id: uid('vfx'), kind: 'buff', from: { x: en.gx, y: en.gy }, to: { x: en.gx, y: en.gy } };
        vfx.push(bVfx);
        events.push({ side: 'enemy', id: en.id, kind: 'cast', vfx: [bVfx] });
      }
    }

    const mainPool = usedBonus || liveEn.apPenalty > 0
      ? []
      : usable.filter((j) => j.category === 'damage' || j.category === 'debuff');
    const chosenJ = mainPool.length > 0 && Math.random() < 0.72 ? mainPool[Math.floor(Math.random() * mainPool.length)] : null;
    const canThrow = !chosenJ && liveEn.apPenalty === 0 && (en.weapon?.maxRange || 2) > 2 && en.kunaiAmmo > 0;
    const rawDesiredM = chosenJ
      ? Math.max(2, getEffectiveRangeMeters(chosenJ.range, false))
      : canThrow
      ? Math.max(2, getEffectiveRangeMeters(`${en.weapon!.maxRange}m`, false))
      : 2;
    const desiredRangeM = Math.max(2, rawDesiredM - liveEn.rangePenalty * CELL_METERS);
    const losBlockers = getLosBlockingGlyphCells(state.glyphs);

    // True BFS tactical maneuvering
    const maxSteps = Math.max(0, Math.floor(liveEn.speed / CELL_METERS));
    const path = chooseEnemyMovePath(en, nextPlayerPos, maxSteps, desiredRangeM, state.obstacles, nextEnemies, losBlockers);
    const startDistFromPlayer = getGridDistanceMeters(nextPlayerPos, { x: en.gx, y: en.gy });
    let moveBlockedByLock = false;
    if (path.length > 0) {
      const dest = path[path.length - 1];
      const endDistFromPlayer = getGridDistanceMeters(nextPlayerPos, dest);
      const livePForLock = getLiveCombatStats('player', nextEffects, nextPlayer);
      if (
        startDistFromPlayer === 2 &&
        endDistFromPlayer > 2 &&
        !livePForLock.isImmobile &&
        !livePForLock.isParalyzed
      ) {
        const pAgiMod = getStatMod(getEffectiveStats(nextPlayer).agi);
        const eAgiMod = getStatMod(en.agi);
        const eTot = Math.floor(Math.random() * 20) + 1 + eAgiMod;
        const pTot = Math.floor(Math.random() * 20) + 1 + pAgiMod;
        if (eTot < pTot) {
          moveBlockedByLock = true;
          enemyLogs.push(
            makeLog('enemy', 'move', state.round, [
              { text: en.name, bold: true, tone: 'dmg' },
              { text: ' tenta di sganciarsi ma resta ' },
              { text: 'Bloccato', bold: true, tone: 'status' },
              { text: ` (Agilità ${eTot} vs ${pTot}): perde il movimento.`, tone: 'muted' },
            ])
          );
          popups.push({ id: uid('pop'), x: en.gx, y: en.gy, text: 'Bloccato!', tone: 'status' });
          playSfx('miss');
        } else {
          enemyLogs.push(
            makeLog('enemy', 'move', state.round, [
              { text: en.name, bold: true, tone: 'dmg' },
              { text: ' supera il contrasto di Agilità e si sgancia ' },
              { text: `(${eTot} vs ${pTot})`, tone: 'muted' },
              { text: '.' },
            ])
          );
        }
      }
      if (!moveBlockedByLock) {
        const origin = { x: en.gx, y: en.gy };
        en.lastPath = [origin, ...path];
        en.gx = dest.x;
        en.gy = dest.y;
        nextEffects = syncGlyphAuras(nextEffects, state.glyphs, nextPlayerPos, nextEnemies);
        liveEn = getLiveCombatStats('enemy', nextEffects, nextPlayer, { enemyObj: en });
        events.push({
          side: 'enemy',
          id: en.id,
          kind: 'move',
          path: [origin, ...path],
        });
        const distAfter = getGridDistanceMeters(nextPlayerPos, { x: en.gx, y: en.gy });
        enemyLogs.push(
          makeLog('enemy', 'move', state.round, [
            { text: en.name, bold: true, tone: 'dmg' },
            { text: ' si sposta di ' },
            { text: `${path.length} ${path.length === 1 ? 'casella' : 'caselle'}`, bold: true, tone: 'move' },
            { text: ` (distanza ${Math.round(distAfter / CELL_METERS)}c).`, tone: 'muted' },
          ])
        );
        playSfx('step');
      }
    }

    if (liveEn.apPenalty > 0) {
      enemyLogs.push(
        makeLog('enemy', 'debuff', state.round, [
          { text: en.name, bold: true, tone: 'dmg' },
          { text: ' è in ' },
          { text: 'Debito PA', bold: true, tone: 'status' },
          { text: ' e perde 2 PA.' },
        ])
      );
      continue;
    }

    const newDist = getGridDistanceMeters(nextPlayerPos, { x: en.gx, y: en.gy });
    const chosenTac = chosenJ ? getJutsuTacticalSpec(chosenJ) : null;
    const hasLos =
      (chosenTac && !chosenTac.requiresLoS) ||
      newDist <= 2 ||
      hasClearLineOfSight({ x: en.gx, y: en.gy }, nextPlayerPos, state.obstacles, [], losBlockers);

    if (newDist > desiredRangeM || !hasLos) {
      if (path.length === 0) {
        enemyLogs.push(
          makeLog('enemy', 'move', state.round, [
            { text: en.name, bold: true, tone: 'dmg' },
            { text: ' cerca una linea di vista libera.', tone: 'muted' },
          ])
        );
      }
      continue;
    }

    if (chosenJ) {
      en.chakra -= chosenJ.chakra;
      en.cooldowns[chosenJ.id] = getJutsuCooldown(chosenJ) + 1;
    } else if (newDist > 2 && canThrow) {
      en.kunaiAmmo -= 1;
      nextThrown.push({ x: nextPlayerPos.x, y: nextPlayerPos.y });
      enemyLogs.push(
        makeLog('enemy', 'attack', state.round, [
          { text: en.name, bold: true, tone: 'dmg' },
          { text: ' lancia un ' },
          { text: 'Kunai', bold: true, tone: 'action' },
          { text: ` (rimasti ${en.kunaiAmmo}).`, tone: 'muted' },
        ])
      );
    }

    const atkName = chosenJ ? chosenJ.name : en.weapon ? en.weapon.name : 'Attacco Fisico';
    const liveP = getLiveCombatStats('player', nextEffects, nextPlayer);
    const effStats = getEffectiveStats(nextPlayer);
    const allJ = getAvailableJutsusForPlayer(nextPlayer);
    const readyReacts = nextPlayer.jutsus
      .map((id) => allJ.find((j) => j.id === id))
      .filter(
        (j): j is JutsuDef =>
          Boolean(j) &&
          j!.category === 'reaction' &&
          !(nextCd[j!.id] > 0) &&
          nextPlayer.chakra >= getJutsuStats(j!, effStats, nextPlayer.jutsuLevels).finalChakra
      );

    if (!liveP.isParalyzed && !liveP.isImmobile && readyReacts.length > 0 && nextPlayer.hp > 0) {
      return {
        player: nextPlayer,
        state: {
          ...state,
          playerPos: nextPlayerPos,
          playerLastPath: nextPlayerLastPath,
          enemies: nextEnemies,
          effects: nextEffects,
          persistentVfx: nextPersistentVfx,
          concentration: nextConc,
          maintenance: nextMaint,
          cooldowns: nextCd,
          thrownKunai: nextThrown,
          logs: [...state.logs, ...enemyLogs],
          pendingReaction: {
            enemyIdx: ai,
            enemyId: en.id,
            enemyName: en.name,
            attackName: atkName,
            chosenJutsu: chosenJ,
            lines: [],
          },
        },
        popups,
        vfx,
        events,
        leveledUp: false,
      };
    }

    const atkVfx: CombatVfx = {
      id: uid('vfx'),
      kind: chosenJ ? inferJutsuVfx(chosenJ, en.element) : newDist > 2 ? 'kunai' : 'slash',
      from: { x: en.gx, y: en.gy },
      to: { ...nextPlayerPos },
      facingFrom: { x: en.gx, y: en.gy },
    };
    const prevHp = nextPlayer.hp;
    const hitPopups: FloatingText[] = [];
    const hitRes = resolveEnemyAttackHit(
      nextPlayer,
      {
        ...state,
        playerPos: nextPlayerPos,
        playerLastPath: nextPlayerLastPath,
        enemies: nextEnemies,
        effects: nextEffects,
        persistentVfx: nextPersistentVfx,
        concentration: nextConc,
        cooldowns: nextCd,
      },
      en,
      chosenJ,
      atkName,
      'none',
      enemyLogs,
      hitPopups
    );
    vfx.push(atkVfx);
    popups.push(...hitPopups);
    events.push({
      side: 'enemy',
      id: en.id,
      kind: chosenJ ? 'cast' : 'attack',
      facingTarget: { ...nextPlayerPos },
      vfx: [atkVfx],
      popups: hitPopups,
    });
    if (hitRes.player.hp < prevHp) {
      events.push({ side: 'player', id: 'player', kind: 'hurt' });
    }
    nextPlayer = hitRes.player;
    nextPlayerPos = hitRes.state.playerPos;
    nextPlayerLastPath = hitRes.state.playerLastPath;
    nextEffects = hitRes.state.effects;
    nextPersistentVfx = hitRes.state.persistentVfx || nextPersistentVfx;
    nextConc = hitRes.state.concentration;
    nextCd = hitRes.state.cooldowns;
    if (nextPlayer.hp <= 0) break;
  }

  return finishEnemyPhase(
    nextPlayer,
    {
      ...state,
      playerPos: nextPlayerPos,
      playerLastPath: nextPlayerLastPath,
      enemies: nextEnemies,
      effects: nextEffects,
      persistentVfx: nextPersistentVfx,
      concentration: nextConc,
      maintenance: nextMaint,
      cooldowns: nextCd,
      thrownKunai: nextThrown,
      pendingReaction: null,
    },
    enemyLogs,
    popups,
    vfx,
    events
  );
}

export function resolvePlayerReaction(
  player: Player,
  state: CombatState,
  chosenReactId: string
): TurnResolutionResult {
  const pr = state.pendingReaction;
  if (!pr) return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  return runEnemyPhase(
    player,
    { ...state, pendingReaction: null },
    {
      enemyIdx: pr.enemyIdx,
      chosenReactId,
      chosenJutsu: pr.chosenJutsu,
      atkName: pr.attackName,
      lines: [],
    }
  );
}

/** Tick maintenance once per round (either on first action or when ending turn). */
function tickMaintenanceOnce(
  player: Player,
  state: CombatState,
  nextEnemies: Enemy[],
  nextEffects: ActiveEffect[],
  logs: CombatLogEntry[],
  popups: FloatingText[],
  vfx: CombatVfx[],
  mainObj?: JutsuDef | null
): {
  player: Player;
  effects: ActiveEffect[];
  maintenance: CombatState['maintenance'];
  maintTicked: boolean;
} {
  if (state.turnBudget.maintTicked || !state.maintenance) {
    return {
      player,
      effects: nextEffects,
      maintenance: state.maintenance,
      maintTicked: state.turnBudget.maintTicked,
    };
  }
  const m = state.maintenance;
  const isNaraCombo = m.id === 'na_1' && mainObj?.id === 'na_2';
  const alive = nextEnemies.filter((e) => e.hp > 0);
  if ((mainObj && !isNaraCombo) || player.chakra < m.upkeepChakra || m.rounds <= 0) {
    logs.push(
      makeLog('system', 'debuff', state.round, [
        { text: 'Mantenimento di ' },
        { text: m.name, bold: true, tone: 'action' },
        { text: ' terminato.', tone: 'muted' },
      ])
    );
    return {
      player,
      effects: nextEffects.filter((e) => e.maintId !== m.id),
      maintenance: null,
      maintTicked: true,
    };
  }
  const nextPlayer = { ...player, chakra: player.chakra - m.upkeepChakra };
  const nextMaint = { ...m, rounds: m.rounds - 1 };
  logs.push(
    makeLog('player', 'debuff', state.round, [
      { text: 'Mantenimento ' },
      { text: m.name, bold: true, tone: 'action' },
      { text: ': ' },
      { text: `-${m.upkeepChakra} CP`, bold: true, tone: 'cp' },
      { text: ` (${nextMaint.rounds}r rimasti).`, tone: 'muted' },
    ])
  );
  if (m.dotDmg > 0) {
    const te = alive.find((e) => e.id === m.targetId);
    if (te) {
      te.hp = Math.max(0, te.hp - m.dotDmg);
      logs.push(
        makeLog('player', 'dot', state.round, [
          { text: 'Soffocamento', bold: true, tone: 'status' },
          { text: ': ' },
          { text: te.name, bold: true, tone: 'dmg' },
          { text: ' subisce ' },
          { text: `-${m.dotDmg} HP`, bold: true, tone: 'dmg' },
          { text: '.' },
        ])
      );
      popups.push({ id: uid('pop'), x: te.gx, y: te.gy, text: `-${m.dotDmg}`, tone: 'damage' });
      vfx.push({ id: uid('vfx'), kind: 'water', from: { x: te.gx, y: te.gy }, to: { x: te.gx, y: te.gy } });
    }
  }
  return {
    player: nextPlayer,
    effects: nextEffects,
    maintenance: nextMaint,
    maintTicked: true,
  };
}

/** Immediate Dofus-style movement: click any reachable cell to walk right away! */
export function executePlayerMove(player: Player, state: CombatState, targetCell: GridPos): TurnResolutionResult {
  if (!state.active || state.phase !== 'combat') {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  }
  if (state.pendingReaction) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Scegli prima la tua Reazione.' };
  }
  const remM = getPlayerRemainingMoveM(player, state);
  const maxSteps = Math.floor(remM / CELL_METERS);
  if (maxSteps <= 0) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Punti Movimento esauriti per questo turno.' };
  }
  const blocked = state.enemies.filter((e) => e.hp > 0).map((e) => ({ x: e.gx, y: e.gy }));
  const path = findPath(state.playerPos, targetCell, state.obstacles, blocked);
  if (path.length === 0) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Casella non raggiungibile.' };
  }
  if (path.length > maxSteps) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: `Troppo lontano (servono ${path.length} PM, rimasti ${maxSteps} PM).` };
  }

  const fullPath = [state.playerPos, ...path];
  const distM = path.length * CELL_METERS;
  const maxMoveM = getPlayerTotalMoveM(player, state);

  // Contrasto di Agilità (Sganciamento) quando lasci il contatto (2m) di un nemico attivo
  const adjEnemies = state.enemies.filter((e) => {
    if (e.hp <= 0) return false;
    if (getGridDistanceMeters(state.playerPos, { x: e.gx, y: e.gy }) !== 2) return false;
    const liveE = getLiveCombatStats('enemy', state.effects, player, { enemyObj: e });
    return !liveE.isImmobile && !liveE.isParalyzed;
  });
  const leavingEnemies = adjEnemies.filter(
    (e) => getGridDistanceMeters(targetCell, { x: e.gx, y: e.gy }) > 2
  );
  const disengageLogs: CombatLogEntry[] = [];
  const movePopups: FloatingText[] = [];

  if (leavingEnemies.length > 0 && state.turnBudget.bonusMoveCells === 0) {
    const guard = [...leavingEnemies].sort((a, b) => (b.tackle ?? b.tai) - (a.tackle ?? a.tai))[0];
    const pDodge = getLiveCombatStats('player', state.effects, player).dodge;
    const eTackle = guard.tackle ?? guard.tai;
    const pTot = Math.floor(Math.random() * 12) + 1 + pDodge;
    const eTot = Math.floor(Math.random() * 12) + 1 + eTackle;

    if (pTot < eTot) {
      playSfx('miss');
      const lockPop: FloatingText = {
        id: uid('pop'),
        x: state.playerPos.x,
        y: state.playerPos.y,
        text: 'Bloccato!',
        tone: 'status',
      };
      const blockedState: CombatState = {
        ...state,
        turnBudget: {
          ...state.turnBudget,
          pmUsed: state.turnBudget.pmMax + state.turnBudget.bonusMoveCells,
        },
        logs: [
          ...state.logs,
          makeLog('player', 'move', state.round, [
            { text: player.name, bold: true, tone: 'actor' },
            { text: ' tenta di sganciarsi da ' },
            { text: guard.name, bold: true, tone: 'dmg' },
            { text: ' ma resta ' },
            { text: 'Bloccato', bold: true, tone: 'status' },
            { text: ` (Fuga ${pTot} vs Blocco ${eTot}): perde i PM rimanenti.`, tone: 'muted' },
          ]),
        ],
      };
      return {
        player,
        state: blockedState,
        popups: [lockPop],
        vfx: [],
        events: [{ side: 'player', id: 'player', kind: 'hurt', popups: [lockPop] }],
        leveledUp: false,
      };
    }

    disengageLogs.push(
      makeLog('player', 'move', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' supera il Blocco di ' },
        { text: guard.name, bold: true, tone: 'dmg' },
        { text: ` e si sgancia (${pTot} vs ${eTot}).`, tone: 'muted' },
      ])
    );
    movePopups.push({
      id: uid('pop'),
      x: targetCell.x,
      y: targetCell.y,
      text: 'Sganciato!',
      tone: 'move',
    });
  }

  playSfx('step');

  const syncedEffects = syncGlyphAuras(state.effects, state.glyphs, targetCell, state.enemies);
  const nextState: CombatState = {
    ...state,
    playerPos: { ...targetCell },
    playerLastPath: fullPath,
    effects: syncedEffects,
    turnBudget: {
      ...state.turnBudget,
      pmUsed: state.turnBudget.pmUsed + path.length,
    },
    logs: [
      ...state.logs,
      ...disengageLogs,
      makeLog('player', 'move', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' si sposta di ' },
        { text: `${path.length} ${path.length === 1 ? 'casella' : 'caselle'}`, bold: true, tone: 'move' },
        { text: ` (PM rimasti: ${Math.max(0, maxSteps - path.length)}).`, tone: 'muted' },
      ]),
    ],
  };

  return {
    player,
    state: nextState,
    popups: movePopups,
    vfx: [],
    events: [{ side: 'player', id: 'player', kind: 'move', path: fullPath, popups: movePopups }],
    leveledUp: false,
  };
}

/** Scatto (2 PA -> +2 PM). */
export function executePlayerDash(player: Player, state: CombatState): TurnResolutionResult {
  if (!state.active || state.phase !== 'combat') {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  }
  if (state.pendingReaction) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Scegli prima la tua Reazione.' };
  }
  if (state.turnBudget.paLeft < 2) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Servono 2 PA per usare Scatto (+2 PM).' };
  }
  const live = getLiveCombatStats('player', state.effects, player);
  if (live.isImmobile) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Sei Immobile: impossibile scattare.' };
  }
  playSfx('jutsu');
  const nextState: CombatState = {
    ...state,
    turnBudget: {
      ...state.turnBudget,
      paLeft: state.turnBudget.paLeft - 2,
      bonusMoveCells: state.turnBudget.bonusMoveCells + 2,
      usedDash: true,
    },
    logs: [
      ...state.logs,
      makeLog('player', 'dash', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' attiva ' },
        { text: 'Scatto', bold: true, tone: 'move' },
        { text: ': ' },
        { text: '+2 PM', bold: true, tone: 'move' },
        { text: ' (-2 PA).', tone: 'muted' },
      ]),
    ],
  };
  const vfx: CombatVfx[] = [{ id: uid('vfx'), kind: 'wind', from: state.playerPos, to: state.playerPos }];
  return {
    player,
    state: nextState,
    popups: [{ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: '+2 PM (-2 PA)', tone: 'move' }],
    vfx,
    events: [{ side: 'player', id: 'player', kind: 'cast', vfx }],
    leveledUp: false,
  };
}

/** Immediate movement/support skill: Dislocazione Istantanea (2 PM + 10 PC, +3 caselle / sgancio libero) or Buff/Heal jutsu (PA cost). */
export function executePlayerBonus(player: Player, state: CombatState, bonusId: string): TurnResolutionResult {
  if (!state.active || state.phase !== 'combat') {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  }
  if (state.pendingReaction) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Scegli prima la tua Reazione.' };
  }

  const allJ = getAvailableJutsusForPlayer(player);
  const effStats = getEffectiveStats(player);
  const der = getDerivedStats(player);
  const newLogs: CombatLogEntry[] = [];
  const popups: FloatingText[] = [];
  const vfx: CombatVfx[] = [];
  let nextEffects = [...state.effects];
  let nextPersistentVfx: PersistentVfx[] = [...(state.persistentVfx || [])];
  let nextConc = state.concentration;
  const nextCd = { ...state.cooldowns };

  if (bonusId === 'flash_step') {
    if ((state.cooldowns.flash_step || 0) > 0) {
      return {
        player,
        state,
        popups: [],
        vfx: [],
        events: [],
        leveledUp: false,
        error: `Dislocazione Istantanea in ricarica (${state.cooldowns.flash_step} ${state.cooldowns.flash_step === 1 ? 'turno' : 'turni'}).`,
      };
    }
    const pmRem = getPlayerRemainingMoveCells(player, state);
    if (pmRem < 2) {
      return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Servono 2 PM disponibili per Dislocazione Istantanea.' };
    }
    const cost = der.armorBase.id === 'outfit_cloak' ? 8 : 10;
    if (player.chakra < cost) {
      return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: `Chakra insufficiente (servono ${cost} PC).` };
    }
    const nextPlayer = { ...player, chakra: player.chakra - cost };
    nextCd.flash_step = FLASH_STEP_CD + 1;
    newLogs.push(
      makeLog('player', 'dash', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' usa ' },
        { text: 'Dislocazione Istantanea', bold: true, tone: 'action' },
        { text: ': ' },
        { text: '+3 caselle e sgancio libero', bold: true, tone: 'move' },
        { text: ' (' },
        { text: `-2 PM`, bold: true, tone: 'move' },
        { text: ', ' },
        { text: `-${cost} PC`, bold: true, tone: 'cp' },
        { text: `, ricarica ${FLASH_STEP_CD}t).`, tone: 'muted' },
      ])
    );
    const pop: FloatingText = { id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: '-2 PM · +3c', tone: 'move' };
    const fx: CombatVfx = { id: uid('vfx'), kind: 'wind', from: state.playerPos, to: state.playerPos };
    popups.push(pop);
    vfx.push(fx);
    playSfx('jutsu');
    const nextState: CombatState = {
      ...state,
      cooldowns: nextCd,
      turnBudget: {
        ...state.turnBudget,
        pmUsed: state.turnBudget.pmUsed + 2,
        bonusMoveCells: state.turnBudget.bonusMoveCells + 3,
      },
      logs: [...state.logs, ...newLogs],
    };
    return {
      player: nextPlayer,
      state: nextState,
      popups,
      vfx,
      events: [{ side: 'player', id: 'player', kind: 'cast', vfx, popups }],
      leveledUp: false,
    };
  }

  const bonusObj = allJ.find((j) => j.id === bonusId);
  if (!bonusObj) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Tecnica non trovata.' };
  }
  if ((nextCd[bonusObj.id] || 0) > 0) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: `${bonusObj.name} è in ricarica.` };
  }
  const jStats = getJutsuStats(bonusObj, effStats, player.jutsuLevels);
  const paCost = jStats.finalPa;
  if (state.turnBudget.paLeft < paCost) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: `PA insufficienti (servono ${paCost} PA, rimasti ${state.turnBudget.paLeft}).` };
  }
  let cost = jStats.finalChakra;
  if (cost > 0 && der.armorBase.id === 'outfit_cloak') cost = Math.max(4, cost - 3);
  if (player.chakra < cost) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: `Chakra insufficiente (servono ${cost} PC).` };
  }

  const nextPlayer = { ...player, chakra: player.chakra - cost };
  if (jStats.finalCd > 0) nextCd[bonusObj.id] = jStats.finalCd + 1;

  if (bonusObj.category === 'heal') {
    const hAmt = Math.max(4, jStats.finalDmg);
    nextPlayer.hp = Math.min(nextPlayer.maxHp, nextPlayer.hp + hAmt);
    if (bonusObj.cleanse) {
      nextEffects = nextEffects.filter((e) => e.target !== 'player' || !e.statusId);
    }
    newLogs.push(
      makeLog('player', 'heal', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' usa ' },
        { text: bonusObj.name, bold: true, tone: 'action' },
        { text: ': ' },
        { text: `+${hAmt} PV`, bold: true, tone: 'heal' },
        ...(bonusObj.cleanse ? [{ text: ' · Status purificati', bold: true, tone: 'status' as const }] : []),
        { text: ` (-${paCost} PA, -${cost} PC).`, tone: 'muted' },
      ])
    );
    popups.push({ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: `+${hAmt} PV`, tone: 'heal' });
    vfx.push({ id: uid('vfx'), kind: inferJutsuVfx(bonusObj, player.element), from: state.playerPos, to: state.playerPos });
    playSfx('heal');
  } else {
    if (bonusObj.concentration) {
      if (nextConc) {
        nextEffects = nextEffects.filter((e) => e.name !== nextConc!.name);
        const removedConc = nextPersistentVfx.filter((pv) => pv.maintId === nextConc!.id);
        nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.maintId !== nextConc!.id);
        pushPersistentEndVfx(removedConc, state.enemies, state.playerPos, vfx);
      }
      nextConc = { id: bonusObj.id, name: bonusObj.name, rounds: jStats.finalDuration };
    }
    nextEffects = nextEffects.filter((e) => e.name !== bonusObj.name);
    nextEffects.push({
      id: uid('eff'),
      target: 'player',
      targetId: 'player',
      name: bonusObj.name,
      stat: bonusObj.bonusStat,
      potency: jStats.finalBonusVal,
      rounds: jStats.finalDuration,
    });
    const bonusVfxKind = inferJutsuVfx(bonusObj, player.element);
    if (bonusVfxKind === 'wind_veil') {
      nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.kind !== 'wind_veil');
      nextPersistentVfx.push({
        id: uid('pvfx'),
        kind: 'wind_veil',
        anchor: state.playerPos,
        targetSide: 'player',
        targetId: 'player',
        rounds: jStats.finalDuration,
        maintId: bonusObj.id,
        startedAt: Date.now(),
      });
    }
    newLogs.push(
      makeLog('player', 'buff', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' attiva ' },
        { text: bonusObj.name, bold: true, tone: 'action' },
        { text: ` (+${jStats.finalBonusVal}, ${jStats.finalDuration}t · -${paCost} PA, -${cost} PC).`, tone: 'muted' },
      ])
    );
    popups.push({ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: bonusObj.name.split(' ')[0], tone: 'status' });
    vfx.push({ id: uid('vfx'), kind: bonusVfxKind, from: state.playerPos, to: state.playerPos });
    playSfx('jutsu');
  }

  const nextState: CombatState = {
    ...state,
    effects: nextEffects,
    persistentVfx: nextPersistentVfx,
    concentration: nextConc,
    cooldowns: nextCd,
    turnBudget: {
      ...state.turnBudget,
      paLeft: Math.max(0, state.turnBudget.paLeft - paCost),
    },
    logs: [...state.logs, ...newLogs],
  };

  return {
    player: nextPlayer,
    state: nextState,
    popups,
    vfx,
    events: [{ side: 'player', id: 'player', kind: bonusObj.category === 'heal' ? 'heal' : 'cast', vfx, popups }],
    leveledUp: false,
  };
}

/** Immediate Main action: weapon attack (2 PA, 0 PC) or damage/debuff/genjutsu (PA + PC), no 1-jutsu/turn cap. */
export function executePlayerMain(
  player: Player,
  state: CombatState,
  mainId: string,
  targetId: string | null,
  explicitTargetCell?: GridPos | null
): TurnResolutionResult {
  if (!state.active || state.phase !== 'combat') {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  }
  if (state.pendingReaction) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Scegli prima la tua Reazione.' };
  }

  const allJ = getAvailableJutsusForPlayer(player);
  const effStats = getEffectiveStats(player);
  const der = getDerivedStats(player);
  const isBasicAtk = mainId === 'basic_atk';
  const mainObj = !isBasicAtk ? allJ.find((j) => j.id === mainId) || null : null;

  if (!isBasicAtk && !mainObj) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Azione non trovata.' };
  }
  if (mainObj && (state.cooldowns[mainObj.id] || 0) > 0) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: `${mainObj.name} è in ricarica.` };
  }

  const nextEnemies = state.enemies.map((e) => ({ ...e, cooldowns: { ...e.cooldowns } }));
  const aliveBefore = nextEnemies.filter((e) => e.hp > 0);
  if (aliveBefore.length === 0) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  }

  const jStatsPre = mainObj ? getJutsuStats(mainObj, effStats, player.jutsuLevels) : null;
  const paCost = mainObj ? jStatsPre!.finalPa : 2;
  if (state.turnBudget.paLeft < paCost) {
    return {
      player,
      state,
      popups: [],
      vfx: [],
      events: [],
      leveledUp: false,
      error: `PA insufficienti (servono ${paCost} PA, rimasti ${state.turnBudget.paLeft}).`,
    };
  }

  const liveP = getLiveCombatStats('player', state.effects, player);
  const isNaraCombo = state.maintenance?.id === 'na_1' && mainObj?.id === 'na_2';
  if ((liveP.isImmobile || Boolean(state.maintenance)) && !isNaraCombo) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Sei Immobile o in mantenimento.' };
  }

  const enemyOnExplicit = explicitTargetCell
    ? aliveBefore.find((e) => e.gx === explicitTargetCell.x && e.gy === explicitTargetCell.y) || null
    : null;
  const fallbackTarget = aliveBefore.find((e) => e.id === targetId) || aliveBefore[0];
  const primaryTarget = enemyOnExplicit || fallbackTarget;
  const castCell: GridPos = explicitTargetCell
    ? { x: explicitTargetCell.x, y: explicitTargetCell.y }
    : { x: primaryTarget.gx, y: primaryTarget.gy };

  const distCells = getGridDistanceCells(state.playerPos, castCell);
  const dist = getGridDistanceMeters(state.playerPos, castCell);
  const rawWepR = der.eqWeapons.length > 0 ? Math.max(...der.eqWeapons.map((w) => w.maxRange || 2)) : 2;
  const jStats = mainObj ? getJutsuStats(mainObj, effStats, player.jutsuLevels) : null;
  const effWepR = rawWepR > 2 && state.playerKunaiAmmo <= 0 ? 2 : rawWepR;

  const tacSpec = mainObj ? getJutsuTacticalSpec(mainObj, jStats!.finalRange) : null;
  const rawMinCells = tacSpec ? tacSpec.minRangeCells : 1;
  const rawMaxCells = tacSpec
    ? tacSpec.maxRangeCells
    : Math.max(1, Math.floor(effWepR / CELL_METERS));
  const maxRangeCells =
    rawMaxCells === 0 ? 0 : Math.max(1, rawMaxCells - liveP.rangePenalty);
  const minRangeCells = maxRangeCells === 0 ? 0 : Math.min(rawMinCells, maxRangeCells);

  const areaSpec = mainObj ? getJutsuAreaSpec(mainObj) : null;
  const vfxSpec = mainObj ? getJutsuVfxSpec(mainObj) : null;
  const isArea = Boolean(areaSpec && areaSpec.shape !== 'SINGLE');
  const requiresLoS = tacSpec ? tacSpec.requiresLoS : true;
  const linearCast = tacSpec ? tacSpec.linearCast : false;

  const tokenBlockers = aliveBefore.map((e) => ({ x: e.gx, y: e.gy }));
  const glyphLosBlockers = getLosBlockingGlyphCells(state.glyphs);
  const hasByakugan = state.concentration?.id === 'hy_1';
  const losOk =
    !requiresLoS ||
    distCells <= 1 ||
    hasByakugan ||
    hasClearLineOfSight(state.playerPos, castCell, state.obstacles, tokenBlockers, glyphLosBlockers);
  const axisOk =
    !linearCast ||
    castCell.x === state.playerPos.x ||
    castCell.y === state.playerPos.y;

  if (maxRangeCells > 0 && distCells > maxRangeCells) {
    return {
      player,
      state,
      popups: [],
      vfx: [],
      events: [],
      leveledUp: false,
      error: `Fuori portata (${distCells} caselle · portata ${minRangeCells}–${maxRangeCells}c).`,
    };
  }
  if (maxRangeCells > 0 && distCells < minRangeCells) {
    return {
      player,
      state,
      popups: [],
      vfx: [],
      events: [],
      leveledUp: false,
      error: `Troppo vicino (${distCells}c · portata min. ${minRangeCells}c).`,
    };
  }
  if (maxRangeCells > 0 && !axisOk) {
    return {
      player,
      state,
      popups: [],
      vfx: [],
      events: [],
      leveledUp: false,
      error: 'Lancio vincolato in linea retta: allineati sulla stessa riga o colonna del bersaglio.',
    };
  }
  if (!losOk) {
    return {
      player,
      state,
      popups: [],
      vfx: [],
      events: [],
      leveledUp: false,
      error: 'Visuale bloccata da un ostacolo o token: sposta la visuale per avere LoS libera.',
    };
  }

  if (explicitTargetCell && !isArea && !enemyOnExplicit) {
    return {
      player,
      state,
      popups: [],
      vfx: [],
      events: [],
      leveledUp: false,
      error: 'Seleziona una casella occupata da un nemico per questa tecnica a bersaglio singolo.',
    };
  }

  let chakraCost = mainObj ? jStats!.finalChakra : 0;
  if (chakraCost > 0 && der.armorBase.id === 'outfit_cloak') chakraCost = Math.max(5, chakraCost - 3);
  if (player.chakra < chakraCost) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: `Chakra insufficiente (servono ${chakraCost} CP).` };
  }

  const newLogs: CombatLogEntry[] = [];
  const popups: FloatingText[] = [];
  const vfx: CombatVfx[] = [];
  const events: PlaybackEvent[] = [];

  let nextPlayer: Player = {
    ...player,
    chakra: player.chakra - chakraCost,
    backpack: { ...player.backpack },
  };
  let nextEffects = [...state.effects];
  let nextGlyphs: ActiveGlyph[] = [...(state.glyphs || [])];
  let nextPersistentVfx: PersistentVfx[] = [...(state.persistentVfx || [])];
  let nextConc = state.concentration;
  let nextMaint = state.maintenance;
  const nextCd = { ...state.cooldowns };
  const nextThrown = [...state.thrownKunai];
  let nextAmmo = state.playerKunaiAmmo;

  const maintRes = tickMaintenanceOnce(nextPlayer, state, nextEnemies, nextEffects, newLogs, popups, vfx, mainObj);
  nextPlayer = maintRes.player;
  nextEffects = maintRes.effects;
  if (state.maintenance && !maintRes.maintenance) {
    const removedMaint = nextPersistentVfx.filter((pv) => pv.maintId === state.maintenance!.id);
    nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.maintId !== state.maintenance!.id);
    pushPersistentEndVfx(removedMaint, nextEnemies, state.playerPos, vfx);
  }
  nextMaint = maintRes.maintenance;

  if (mainObj && jStats && jStats.finalCd > 0) {
    nextCd[mainObj.id] = jStats.finalCd + 1;
  }

  // Weapon specials from items.js when performing basic weapon attack
  const hasFuma = isBasicAtk && der.eqWeapons.some((w) => w.id === 'wep_fuma');
  const hasFanProf = isBasicAtk && der.eqWeapons.some((w) => w.id === 'wep_fan' && isProficientWithWeapon(nextPlayer, w));
  const hasRaijinProf = isBasicAtk && der.eqWeapons.some((w) => w.id === 'wep_raijin' && isProficientWithWeapon(nextPlayer, w));
  const hasKubikiribochoProf =
    isBasicAtk && der.eqWeapons.some((w) => w.id === 'wep_kubikiribocho' && isProficientWithWeapon(nextPlayer, w));
  const hasSamehadaProf =
    isBasicAtk && der.eqWeapons.some((w) => w.id === 'wep_samehada' && isProficientWithWeapon(nextPlayer, w));

  const weaponIsArea = hasFanProf && dist >= 2;
  const finalIsArea = isArea || weaponIsArea;

  if (isBasicAtk && dist > 2 && rawWepR > 2) {
    nextAmmo = Math.max(0, nextAmmo - 1);
    if (nextPlayer.backpack.kunai > 0) {
      nextPlayer.backpack.kunai -= 1;
      if (nextPlayer.backpack.kunai <= 0) delete nextPlayer.backpack.kunai;
    }
    nextThrown.push({ x: primaryTarget.gx, y: primaryTarget.gy });
    newLogs.push(
      makeLog('player', 'attack', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' lancia 1 ' },
        { text: 'Kunai', bold: true, tone: 'action' },
        { text: ` (rimasti ${nextAmmo}, recuperabili a fine scontro).`, tone: 'muted' },
      ])
    );
  }

  const vfxKind: VfxKind = mainObj
    ? inferJutsuVfx(mainObj, player.element)
    : hasFanProf
    ? 'wind'
    : hasRaijinProf
    ? 'lightning'
    : inferWeaponVfx(player, dist);
  const activeAreaSpec =
    areaSpec && areaSpec.shape !== 'SINGLE'
      ? areaSpec
      : weaponIsArea
      ? { shape: 'LINEA_PERP' as const, radiusCells: 1, anchor: 'target' as const }
      : null;
  const areaCells: GridPos[] = activeAreaSpec
    ? getAreaCells(state.playerPos, castCell, activeAreaSpec, GRID_COLS, GRID_ROWS)
    : [castCell];
  const areaKeySet = new Set(areaCells.map((c) => `${c.x},${c.y}`));
  const targets = finalIsArea
    ? aliveBefore.filter(
        (e) =>
          areaKeySet.has(`${e.gx},${e.gy}`) ||
          (!explicitTargetCell && activeAreaSpec?.shape === 'ANELLO' && e.id === primaryTarget.id)
      )
    : [primaryTarget];

  const staggerAnchor = activeAreaSpec?.anchor === 'origin' ? state.playerPos : castCell;

  events.push({
    side: 'player',
    id: 'player',
    kind: mainObj ? (mainObj.type === 'tai' ? 'attack' : 'cast') : 'attack',
    facingTarget: castCell,
  });

  // Spawn persistent glyph on the isometric floor whenever a glyphSpec jutsu is cast
  if (mainObj?.glyphSpec) {
    const gSpec = mainObj.glyphSpec;
    const glyphDur = gSpec.duration + (jStats && jStats.mastery >= 3 ? 1 : 0);
    nextGlyphs = nextGlyphs.filter((g) => g.jutsuId !== mainObj.id);
    nextGlyphs.push({
      id: uid('glyph'),
      jutsuId: mainObj.id,
      name: gSpec.name,
      kind: gSpec.kind,
      ownerSide: 'player',
      ownerId: 'player',
      ownerElement: mainObj.reqElement || nextPlayer.element,
      cells: [...areaCells],
      rounds: glyphDur,
      spec: gSpec,
    });
    newLogs.push(
      makeLog('system', 'debuff', state.round, [
        { text: 'Glifo attivo: ', tone: 'muted' },
        { text: gSpec.name, bold: true, tone: 'status' },
        { text: ` (${glyphDur}t · ${gSpec.effectSummary}).`, tone: 'muted' },
      ])
    );
  }

  if (mainObj && mainObj.category === 'debuff') {
    const isCrit = Math.random() * 100 < liveP.critPct;
    if (mainObj.id === 'el_water_mist') {
      nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.kind !== 'water_mist');
      nextPersistentVfx.push({
        id: uid('pvfx'),
        kind: 'water_mist',
        anchor: castCell,
        cells: areaCells,
        rounds: jStats!.finalDuration,
        startedAt: Date.now(),
      });
    } else if (mainObj.id === 'el_fire_3') {
      nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.kind !== 'fire_ash');
      nextPersistentVfx.push({
        id: uid('pvfx'),
        kind: 'fire_ash',
        anchor: castCell,
        cells: areaCells,
        rounds: jStats!.finalDuration,
        startedAt: Date.now(),
      });
    } else if (mainObj.id === 'el_earth_2') {
      nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.kind !== 'earth_swamp');
      nextPersistentVfx.push({
        id: uid('pvfx'),
        kind: 'earth_swamp',
        anchor: castCell,
        cells: areaCells,
        rounds: jStats!.finalDuration,
        startedAt: Date.now(),
      });
    } else if (mainObj.id === 'nehan_shoja') {
      nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.kind !== 'gen_nirvana');
      nextPersistentVfx.push({
        id: uid('pvfx'),
        kind: 'gen_nirvana',
        anchor: castCell,
        cells: areaCells,
        rounds: jStats!.finalDuration,
        startedAt: Date.now(),
      });
    } else if (mainObj.id === 'gen_kokuangyo') {
      nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.kind !== 'gen_darkness');
      nextPersistentVfx.push({
        id: uid('pvfx'),
        kind: 'gen_darkness',
        anchor: castCell,
        cells: areaCells,
        rounds: jStats!.finalDuration,
        startedAt: Date.now(),
      });
    }
    if (targets.length === 0) {
      vfx.push({
        id: uid('vfx'),
        kind: vfxKind,
        from: state.playerPos,
        to: castCell,
        isArea: finalIsArea,
        durationTurns: jStats!.finalDuration,
        cells: finalIsArea ? areaCells : undefined,
        delayMs: 0,
        vfxStrategy: vfxSpec?.strategy,
        zLayer: vfxSpec?.zLayer,
      });
      newLogs.push(
        makeLog('player', 'debuff', state.round, [
          { text: player.name, bold: true, tone: 'actor' },
          { text: ' attiva ' },
          { text: mainObj.name, bold: true, tone: 'action' },
          { text: ' sull’area.', tone: 'muted' },
        ])
      );
      playSfx('jutsu');
    }
    targets.forEach((t) => {
      const fx: CombatVfx = {
        id: uid('vfx'),
        kind: vfxKind,
        from: state.playerPos,
        to: { x: t.gx, y: t.gy },
        isArea: finalIsArea,
        durationTurns: jStats!.finalDuration,
        cells: finalIsArea ? areaCells : undefined,
        delayMs: vfxSpec ? getGridDistanceCells(staggerAnchor, { x: t.gx, y: t.gy }) * vfxSpec.staggerMs : 0,
        vfxStrategy: vfxSpec?.strategy,
        zLayer: vfxSpec?.zLayer,
      };
      vfx.push(fx);
      const liveTRes = getLiveCombatStats('enemy', nextEffects, nextPlayer, { enemyObj: t });
      const resistChance = mainObj.type === 'gen' ? getControlResistChance(liveTRes.mentalRes, effStats.gen) : 0;
      if (resistChance > 0 && Math.random() * 100 < resistChance) {
        popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: 'Resistito!', tone: 'status' });
        newLogs.push(
          makeLog('player', 'debuff', state.round, [
            { text: t.name, bold: true, tone: 'dmg' },
            { text: ' resiste a ' },
            { text: mainObj.name, bold: true, tone: 'action' },
            { text: ` (Res. Mentale ${resistChance}%).`, tone: 'muted' },
          ])
        );
        playSfx('miss');
        return;
      }
      const stId: StatusId = mainObj.statusId || (mainObj.dotDmg ? 'burned' : 'immobilized');
      const stObj = STATUS_CATALOG[stId];
      const dur = jStats!.finalDuration + (isCrit ? 1 : 0);
      const potency = jStats!.finalPotency + (isCrit ? 1 : 0);
      const dotVal =
        mainObj.type === 'gen' && jStats!.finalDotDmg > 0
          ? Math.max(1, Math.round(jStats!.finalDotDmg * (1 - Math.min(40, liveTRes.mentalRes) / 100)))
          : jStats!.finalDotDmg;
      const res1 = applyNonStacking(nextEffects, 'enemy', t.id, stId, potency, dur, dotVal, {
        maintId: mainObj.maintenance ? mainObj.id : null,
      });
      nextEffects = res1.next;
      if (mainObj.extraStatusId) {
        const res2 = applyNonStacking(nextEffects, 'enemy', t.id, mainObj.extraStatusId, potency, dur, 0, {
          maintId: mainObj.maintenance ? mainObj.id : null,
        });
        nextEffects = res2.next;
      }
      if (mainObj.apLoss) {
        const room = Math.max(0, MAX_AP_LOSS_PER_TURN - (t.apLossTakenThisTurn || 0));
        const appliedAp = Math.min(room, mainObj.apLoss);
        if (appliedAp > 0) {
          t.apLossTakenThisTurn = (t.apLossTakenThisTurn || 0) + appliedAp;
          const apRes = applyNonStacking(nextEffects, 'enemy', t.id, 'ap_debt', appliedAp, 1);
          nextEffects = apRes.next;
          popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: `-${appliedAp} PA`, tone: 'status' });
        }
      }
      if (mainObj.pmLoss) {
        const room = Math.max(0, MAX_PM_LOSS_PER_TURN - (t.pmLossTakenThisTurn || 0));
        const appliedPm = Math.min(room, mainObj.pmLoss);
        if (appliedPm > 0) {
          t.pmLossTakenThisTurn = (t.pmLossTakenThisTurn || 0) + appliedPm;
          const pmRes = applyNonStacking(nextEffects, 'enemy', t.id, 'pm_reduced', appliedPm, 2);
          nextEffects = pmRes.next;
          popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: `-${appliedPm} PM`, tone: 'status' });
        }
      }
      if (mainObj.id === 'el_water_prison') {
        nextPersistentVfx = nextPersistentVfx.filter(
          (pv) => !(pv.kind === 'water_prison' && pv.targetId === t.id)
        );
        nextPersistentVfx.push({
          id: uid('pvfx'),
          kind: 'water_prison',
          anchor: { x: t.gx, y: t.gy },
          targetSide: 'enemy',
          targetId: t.id,
          maintId: mainObj.id,
          rounds: dur,
          startedAt: Date.now(),
        });
      } else if (mainObj.id === 'kokohi') {
        nextPersistentVfx = nextPersistentVfx.filter(
          (pv) => !(pv.kind === 'gen_kokohi' && pv.targetId === t.id)
        );
        nextPersistentVfx.push({
          id: uid('pvfx'),
          kind: 'gen_kokohi',
          anchor: { x: t.gx, y: t.gy },
          targetSide: 'enemy',
          targetId: t.id,
          rounds: dur,
          startedAt: Date.now(),
        });
      } else if (mainObj.id === 'magen_jubaku') {
        nextPersistentVfx = nextPersistentVfx.filter(
          (pv) => !(pv.kind === 'gen_jubaku' && pv.targetId === t.id)
        );
        nextPersistentVfx.push({
          id: uid('pvfx'),
          kind: 'gen_jubaku',
          anchor: { x: t.gx, y: t.gy },
          targetSide: 'enemy',
          targetId: t.id,
          rounds: dur,
          startedAt: Date.now(),
        });
      }
      if (mainObj.maintenance) {
        const resSelf = applyNonStacking(nextEffects, 'player', 'player', 'immobilized', 2, dur, 0, {
          maintId: mainObj.id,
        });
        nextEffects = resSelf.next;
        nextMaint = {
          id: mainObj.id,
          name: mainObj.name,
          targetId: t.id,
          upkeepChakra: mainObj.upkeepChakra || 8,
          dotDmg: mainObj.dotDmg ? jStats!.finalDotDmg : 0,
          rounds: dur,
        };
      }
      if (mainObj.pushCells || mainObj.pullCells) {
        const isPull = Boolean(mainObj.pullCells && !mainObj.pushCells);
        const amt = mainObj.pushCells || mainObj.pullCells || 1;
        const occ = [
          state.playerPos,
          ...nextEnemies.filter((e) => e.hp > 0 && e.id !== t.id).map((e) => ({ x: e.gx, y: e.gy })),
        ];
        const disp = applyDisplacement(staggerAnchor, { x: t.gx, y: t.gy }, amt, isPull, state.obstacles, occ, nextPlayer.level);
        if (disp.path.length > 0) {
          const orig = { x: t.gx, y: t.gy };
          t.gx = disp.finalPos.x;
          t.gy = disp.finalPos.y;
          events.push({ side: 'enemy', id: t.id, kind: 'move', path: [orig, ...disp.path] });
        }
        if (disp.collisionDmg > 0) {
          t.hp = Math.max(0, t.hp - disp.collisionDmg);
          popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: `URTO -${disp.collisionDmg}`, tone: 'damage' });
          newLogs.push(
            makeLog('player', 'attack', state.round, [
              { text: t.name, bold: true, tone: 'dmg' },
              { text: ' si schianta contro un ostacolo: ' },
              { text: `-${disp.collisionDmg} PV`, bold: true, tone: 'dmg' },
              { text: '!' },
            ])
          );
        }
      }
      newLogs.push(
        makeLog('player', 'debuff', state.round, [
          { text: player.name, bold: true, tone: 'actor' },
          { text: ' usa ' },
          { text: mainObj.name, bold: true, tone: 'action' },
          { text: ' su ' },
          { text: t.name, bold: true, tone: 'dmg' },
          { text: isCrit ? ' (CRITICO) ' : ': ' },
          { text: 'applica ' },
          { text: stObj.name, bold: true, tone: 'status' },
          { text: ` (${dur}t)`, tone: 'muted' },
        ])
      );
      popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: isCrit ? `CRIT ${stObj.short}` : stObj.short, tone: isCrit ? 'crit' : 'status' });
      events.push({ side: 'enemy', id: t.id, kind: 'hurt' });
      playSfx(isCrit ? 'crit' : 'jutsu');
    });
  } else {
    const atkType = mainObj ? mainObj.type : 'tai';
    const meleeFumaMult = hasFuma && dist <= 2 ? 0.75 : 1.0;
    const baseAtkDmg = mainObj ? jStats!.finalDmg : Math.max(5, Math.round(4 + (der.weaponDmgBonus || 2)));
    const offStatKey = mainObj?.scaleStat || (isBasicAtk ? 'mnd' : atkType === 'tai' ? 'tai' : 'nin');
    const offStatVal = effStats[offStatKey] || 0;
    const rawDmg = baseAtkDmg * meleeFumaMult;
    const techName = mainObj
      ? `${mainObj.name} (Lv.${jStats!.mastery})`
      : der.eqWeapons.map((w) => w.name).join(' + ') || 'Attacco Fisico';
    const atkEl = mainObj
      ? mainObj.reqElement || (mainObj.type === 'nin' ? nextPlayer.element : null)
      : hasFanProf
      ? 'Vento'
      : hasRaijinProf
      ? 'Fulmine'
      : null;

    if (mainObj?.id === 'el_water_3') {
      nextPersistentVfx = nextPersistentVfx.filter((pv) => pv.kind !== 'water_wave');
      nextPersistentVfx.push({
        id: uid('pvfx'),
        kind: 'water_wave',
        anchor: castCell,
        cells: areaCells,
        rounds: jStats!.finalDuration,
        startedAt: Date.now(),
      });
    }
    if (targets.length === 0) {
      vfx.push({
        id: uid('vfx'),
        kind: vfxKind,
        from: state.playerPos,
        to: castCell,
        isArea: finalIsArea,
        durationTurns: jStats?.finalDuration,
        cells: finalIsArea ? areaCells : undefined,
        delayMs: 0,
        vfxStrategy: vfxSpec?.strategy,
        zLayer: vfxSpec?.zLayer,
      });
      newLogs.push(
        makeLog('player', 'jutsu', state.round, [
          { text: player.name, bold: true, tone: 'actor' },
          { text: ' lancia ' },
          { text: techName, bold: true, tone: 'action' },
          { text: ' su una casella vuota (nessun nemico colpito).', tone: 'muted' },
        ])
      );
      playSfx('jutsu');
    }
    targets.forEach((t) => {
      const fx: CombatVfx = {
        id: uid('vfx'),
        kind: vfxKind,
        from: state.playerPos,
        to: { x: t.gx, y: t.gy },
        isArea: finalIsArea,
        durationTurns: jStats?.finalDuration,
        cells: finalIsArea ? areaCells : undefined,
        delayMs: vfxSpec ? getGridDistanceCells(staggerAnchor, { x: t.gx, y: t.gy }) * vfxSpec.staggerMs : 0,
        vfxStrategy: vfxSpec?.strategy,
        zLayer: vfxSpec?.zLayer,
      };
      vfx.push(fx);
      let liveT = getLiveCombatStats('enemy', nextEffects, nextPlayer, { enemyObj: t });
      const isCrit = Math.random() * 100 < liveP.critPct;
      let reactName: string | null = null;
      const enReacts = t.jutsus.filter(
        (j) => j.category === 'reaction' && !(t.cooldowns[j.id] > 0) && t.chakra >= j.chakra
      );
      if (!liveT.isParalyzed && !liveT.isImmobile && enReacts.length > 0 && !isCrit && Math.random() < 0.35) {
        const r = enReacts[0];
        t.chakra -= r.chakra;
        t.cooldowns[r.id] = getJutsuCooldown(r) + 1;
        nextEffects.push({
          id: uid('eff'),
          target: 'enemy',
          targetId: t.id,
          name: r.name,
          stat: 'defAll',
          potency: r.bonusVal || 2,
          rounds: 1,
          isReaction: true,
        });
        if (r.id === 'el_water_wall' || r.id === 'el_earth_wall') {
          const wallKind = r.id === 'el_earth_wall' ? 'earth_wall' : 'water_wall';
          vfx.push({
            id: uid('vfx'),
            kind: wallKind,
            from: { x: t.gx, y: t.gy },
            to: { x: t.gx, y: t.gy },
            facingFrom: state.playerPos,
            durationTurns: 1,
          });
          nextPersistentVfx.push({
            id: uid('pvfx'),
            kind: wallKind,
            anchor: { x: t.gx, y: t.gy },
            targetSide: 'enemy',
            targetId: t.id,
            facingFrom: { ...state.playerPos },
            rounds: 1,
            startedAt: Date.now(),
          });
        }
        liveT = getLiveCombatStats('enemy', nextEffects, nextPlayer, { enemyObj: t });
        reactName = r.name;
      }

      const affPct = getEffectiveAffinityPct(liveP, atkType, atkEl || undefined);
      let resPct = getEffectiveResistancePct(liveT, atkType, atkEl || undefined);
      if (hasKubikiribochoProf && atkType === 'tai') {
        resPct = Math.round(resPct * 0.8);
      }
      const elMult =
        atkEl && (atkType === 'nin' || hasFanProf || hasRaijinProf)
          ? getElementMultiplier(atkEl, t.element)
          : 1.0;

      const dmg = computeFinalDamage({
        baseDmg: rawDmg * elMult,
        offStat: offStatVal,
        affinityPct: affPct,
        resistPct: resPct,
        isCrit,
      });
      t.hp = Math.max(0, t.hp - dmg);

      const segs: LogSegment[] = [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' usa ' },
        { text: techName, bold: true, tone: 'action' },
        { text: ' su ' },
        { text: t.name, bold: true, tone: 'dmg' },
        { text: ': ' },
        { text: isCrit ? `CRITICO -${dmg} PV` : `-${dmg} PV`, bold: true, tone: 'dmg' },
      ];
      if (elMult > 1) segs.push({ text: ' · Vantaggio', tone: 'gold' });
      if (elMult < 1) segs.push({ text: ' · Resistito', tone: 'muted' });
      if (hasKubikiribochoProf && atkType === 'tai') segs.push({ text: ' · -20% Res. Fis.', tone: 'status' });
      if (meleeFumaMult < 1) segs.push({ text: ' · Mischia -25%', tone: 'muted' });
      if (hasSamehadaProf) {
        nextPlayer.hp = Math.min(nextPlayer.maxHp, nextPlayer.hp + 4);
        segs.push({ text: ' · ' }, { text: '+4 PV', bold: true, tone: 'heal' });
        popups.push({ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: '+4 PV', tone: 'heal' });
      }
      segs.push({
        text: ` (-${resPct}% ${atkEl ? `Res. ${atkEl}` : 'Res. Fisica'}, -${paCost} PA${chakraCost > 0 ? `, -${chakraCost} PC` : ''})`,
        tone: 'muted',
      });
      newLogs.push(makeLog('player', mainObj ? 'jutsu' : 'attack', state.round, segs));

      if (reactName) {
        newLogs.push(
          makeLog('enemy', 'reaction', state.round, [
            { text: t.name, bold: true, tone: 'dmg' },
            { text: ' reagisce con ' },
            { text: reactName, bold: true, tone: 'action' },
            { text: '.', tone: 'muted' },
          ])
        );
      }

      const concRes = checkConcentrationMaintain(nextEffects, nextConc, nextEnemies, nextPlayer, t.name, 'enemy', t.id, dmg);
      nextEffects = concRes.effects;
      nextConc = concRes.concentration;
      if (concRes.message) {
        newLogs.push(makeLog('system', 'debuff', state.round, [{ text: concRes.message, tone: 'status' }]));
      }

      // Guaranteed status application (empowered on Crit!)
      if (mainObj?.statusChance) {
        const stId = mainObj.statusChance;
        const stObj = STATUS_CATALOG[stId];
        const dur = jStats!.finalDuration + (isCrit ? 1 : 0);
        const dotAmt = jStats!.finalDotDmg > 0 ? Math.round(jStats!.finalDotDmg * (isCrit ? 1.25 : 1)) : 0;
        const res = applyNonStacking(
          nextEffects,
          'enemy',
          t.id,
          stId,
          jStats!.finalPotency + (isCrit ? 1 : 0),
          dur,
          dotAmt
        );
        nextEffects = res.next;
        if (res.applied && mainObj.id === 'el_earth_4' && t.hp > 0) {
          nextPersistentVfx = nextPersistentVfx.filter(
            (pv) => !(pv.kind === 'earth_pillars' && pv.targetId === t.id)
          );
          nextPersistentVfx.push({
            id: uid('pvfx'),
            kind: 'earth_pillars',
            anchor: { x: t.gx, y: t.gy },
            targetSide: 'enemy',
            targetId: t.id,
            rounds: dur,
            startedAt: Date.now(),
          });
        }
        if (res.applied) {
          newLogs.push(
            makeLog('player', 'debuff', state.round, [
              { text: t.name, bold: true, tone: 'dmg' },
              { text: ' subisce ' },
              { text: stObj.name, bold: true, tone: 'status' },
              { text: ` (${dur}t${isCrit ? ' potenziato' : ''}).`, tone: 'muted' },
            ])
          );
        }
      }
      if (mainObj?.apLoss) {
        const room = Math.max(0, MAX_AP_LOSS_PER_TURN - (t.apLossTakenThisTurn || 0));
        const appliedAp = Math.min(room, mainObj.apLoss);
        if (appliedAp > 0) {
          t.apLossTakenThisTurn = (t.apLossTakenThisTurn || 0) + appliedAp;
          const apRes = applyNonStacking(nextEffects, 'enemy', t.id, 'ap_debt', appliedAp, 1);
          nextEffects = apRes.next;
          if (apRes.applied) {
            popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: `-${appliedAp} PA`, tone: 'status' });
          }
        }
      }
      if (mainObj?.pmLoss) {
        const room = Math.max(0, MAX_PM_LOSS_PER_TURN - (t.pmLossTakenThisTurn || 0));
        const appliedPm = Math.min(room, mainObj.pmLoss);
        if (appliedPm > 0) {
          t.pmLossTakenThisTurn = (t.pmLossTakenThisTurn || 0) + appliedPm;
          const pmRes = applyNonStacking(nextEffects, 'enemy', t.id, 'pm_reduced', appliedPm, 2);
          nextEffects = pmRes.next;
          if (pmRes.applied) {
            popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: `-${appliedPm} PM`, tone: 'status' });
          }
        }
      }
      if (mainObj && (mainObj.pushCells || mainObj.pullCells) && t.hp > 0) {
        const isPull = Boolean(mainObj.pullCells && !mainObj.pushCells);
        const amt = mainObj.pushCells || mainObj.pullCells || 1;
        const occ = [
          state.playerPos,
          ...nextEnemies.filter((e) => e.hp > 0 && e.id !== t.id).map((e) => ({ x: e.gx, y: e.gy })),
        ];
        const disp = applyDisplacement(staggerAnchor, { x: t.gx, y: t.gy }, amt, isPull, state.obstacles, occ, nextPlayer.level);
        if (disp.path.length > 0) {
          const orig = { x: t.gx, y: t.gy };
          t.gx = disp.finalPos.x;
          t.gy = disp.finalPos.y;
          events.push({ side: 'enemy', id: t.id, kind: 'move', path: [orig, ...disp.path] });
          newLogs.push(
            makeLog('player', 'move', state.round, [
              { text: t.name, bold: true, tone: 'dmg' },
              { text: isPull ? ' viene attirato di ' : ' viene spinto di ' },
              { text: `${disp.path.length}c`, bold: true, tone: 'move' },
              { text: '.' },
            ])
          );
        }
        if (disp.collisionDmg > 0) {
          t.hp = Math.max(0, t.hp - disp.collisionDmg);
          popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: `URTO -${disp.collisionDmg}`, tone: 'damage' });
          newLogs.push(
            makeLog('player', 'attack', state.round, [
              { text: t.name, bold: true, tone: 'dmg' },
              { text: ' si schianta contro un ostacolo: ' },
              { text: `-${disp.collisionDmg} PV`, bold: true, tone: 'dmg' },
              { text: '!' },
            ])
          );
        }
      }

      popups.push({ id: uid('pop'), x: t.gx, y: t.gy, text: isCrit ? `CRIT -${dmg}` : `-${dmg}`, tone: isCrit ? 'crit' : 'damage' });
      events.push({ side: 'enemy', id: t.id, kind: 'hurt' });
      playSfx(isCrit ? 'crit' : 'hit');
    });
  }

  // Sync zone auras after glyph spawn & push/pull displacements
  nextEffects = syncGlyphAuras(nextEffects, nextGlyphs, state.playerPos, nextEnemies);

  const nextState: CombatState = {
    ...state,
    enemies: nextEnemies,
    effects: nextEffects,
    glyphs: nextGlyphs,
    persistentVfx: nextPersistentVfx,
    concentration: nextConc,
    maintenance: nextMaint,
    cooldowns: nextCd,
    thrownKunai: nextThrown,
    playerKunaiAmmo: nextAmmo,
    turnBudget: {
      ...state.turnBudget,
      paLeft: Math.max(0, state.turnBudget.paLeft - paCost),
      maintTicked: maintRes.maintTicked,
    },
    logs: [...state.logs, ...newLogs],
  };

  const endCheck = finalizeIfEnded(nextPlayer, nextState);
  return {
    player: endCheck.player,
    state: endCheck.state,
    popups,
    vfx,
    events,
    leveledUp: endCheck.leveledUp,
  };
}

/** Immediate Consumable item action (1 item/turn). */
export function executePlayerItem(
  player: Player,
  state: CombatState,
  itemId: string,
  targetId: string | null
): TurnResolutionResult {
  if (!state.active || state.phase !== 'combat') {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  }
  if (state.pendingReaction) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Scegli prima la tua Reazione.' };
  }
  if (state.turnBudget.usedItem) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Hai già usato un oggetto in questo turno.' };
  }
  const iObj = CONSUMABLE_CATALOG.find((c) => c.id === itemId);
  if (!iObj || (player.backpack[iObj.id] || 0) <= 0) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Oggetto non disponibile nello zaino.' };
  }

  const nextPlayer: Player = { ...player, backpack: { ...player.backpack } };
  nextPlayer.backpack[iObj.id] -= 1;
  if (nextPlayer.backpack[iObj.id] <= 0) delete nextPlayer.backpack[iObj.id];

  const nextEnemies = state.enemies.map((e) => ({ ...e }));
  const alive = nextEnemies.filter((e) => e.hp > 0);
  const targetEn = alive.find((e) => e.id === targetId) || alive[0];
  let nextEffects = [...state.effects];
  const newLogs: CombatLogEntry[] = [];
  const popups: FloatingText[] = [];
  const vfx: CombatVfx[] = [];
  const events: PlaybackEvent[] = [];

  let nextTurnBudget = { ...state.turnBudget, usedItem: true };
  if (iObj.id === 'soldier_pill') {
    nextTurnBudget = { ...nextTurnBudget, paLeft: nextTurnBudget.paLeft + 1 };
    newLogs.push(
      makeLog('player', 'item', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' usa ' },
        { text: 'Pillola del Soldato', bold: true, tone: 'action' },
        { text: ': ' },
        { text: '+1 PA', bold: true, tone: 'gold' },
        { text: ' (non ricarica PC).' },
      ])
    );
    popups.push({ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: '+1 PA', tone: 'status' });
    vfx.push({ id: uid('vfx'), kind: 'buff', from: state.playerPos, to: state.playerPos });
    events.push({ side: 'player', id: 'player', kind: 'heal', vfx, popups });
    playSfx('heal');
  } else if (iObj.id === 'med_salve') {
    nextPlayer.hp = Math.min(nextPlayer.maxHp, nextPlayer.hp + 18);
    newLogs.push(
      makeLog('player', 'heal', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' usa ' },
        { text: 'Unguento Medico', bold: true, tone: 'action' },
        { text: ': ' },
        { text: '+18 PV', bold: true, tone: 'heal' },
        { text: '.' },
      ])
    );
    popups.push({ id: uid('pop'), x: state.playerPos.x, y: state.playerPos.y, text: '+18 PV', tone: 'heal' });
    vfx.push({ id: uid('vfx'), kind: 'heal', from: state.playerPos, to: state.playerPos });
    events.push({ side: 'player', id: 'player', kind: 'heal', vfx, popups });
    playSfx('heal');
  } else if (iObj.id === 'smoke_bomb' && targetEn) {
    const res = applyNonStacking(nextEffects, 'enemy', targetEn.id, 'blinded', 2, 2);
    nextEffects = res.next;
    newLogs.push(
      makeLog('player', 'item', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' lancia ' },
        { text: 'Bomba Fumogena', bold: true, tone: 'action' },
        { text: ' su ' },
        { text: targetEn.name, bold: true, tone: 'dmg' },
        { text: ': ' },
        { text: 'Accecato (2t)', bold: true, tone: 'status' },
        { text: '.' },
      ])
    );
    popups.push({ id: uid('pop'), x: targetEn.gx, y: targetEn.gy, text: 'ACC', tone: 'status' });
    vfx.push({ id: uid('vfx'), kind: 'smoke', from: state.playerPos, to: { x: targetEn.gx, y: targetEn.gy } });
    events.push({ side: 'player', id: 'player', kind: 'attack', facingTarget: { x: targetEn.gx, y: targetEn.gy } });
    playSfx('jutsu');
  } else if (iObj.id === 'ninja_wire' && targetEn) {
    const res = applyNonStacking(nextEffects, 'enemy', targetEn.id, 'immobilized', 2, 2);
    nextEffects = res.next;
    newLogs.push(
      makeLog('player', 'item', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' usa ' },
        { text: 'Filo Metallico Ninja', bold: true, tone: 'action' },
        { text: ' su ' },
        { text: targetEn.name, bold: true, tone: 'dmg' },
        { text: ': ' },
        { text: 'Immobile (2t)', bold: true, tone: 'status' },
        { text: '.' },
      ])
    );
    popups.push({ id: uid('pop'), x: targetEn.gx, y: targetEn.gy, text: 'IMM', tone: 'status' });
    vfx.push({ id: uid('vfx'), kind: 'wire', from: state.playerPos, to: { x: targetEn.gx, y: targetEn.gy } });
    events.push({ side: 'player', id: 'player', kind: 'attack', facingTarget: { x: targetEn.gx, y: targetEn.gy } });
    playSfx('jutsu');
  } else if (iObj.id === 'paper_bomb' && targetEn) {
    const dmg = 12 + Math.floor(Math.random() * 7);
    targetEn.hp = Math.max(0, targetEn.hp - dmg);
    newLogs.push(
      makeLog('player', 'item', state.round, [
        { text: player.name, bold: true, tone: 'actor' },
        { text: ' piazza ' },
        { text: 'Carta Bomba', bold: true, tone: 'action' },
        { text: ' su ' },
        { text: targetEn.name, bold: true, tone: 'dmg' },
        { text: ': ' },
        { text: `-${dmg} PV`, bold: true, tone: 'dmg' },
        { text: '.' },
      ])
    );
    popups.push({ id: uid('pop'), x: targetEn.gx, y: targetEn.gy, text: `-${dmg}`, tone: 'crit' });
    vfx.push({ id: uid('vfx'), kind: 'explosion', from: state.playerPos, to: { x: targetEn.gx, y: targetEn.gy } });
    events.push({ side: 'player', id: 'player', kind: 'attack', facingTarget: { x: targetEn.gx, y: targetEn.gy } });
    events.push({ side: 'enemy', id: targetEn.id, kind: 'hurt' });
    playSfx('crit');
  }

  const nextState: CombatState = {
    ...state,
    enemies: nextEnemies,
    effects: nextEffects,
    turnBudget: nextTurnBudget,
    logs: [...state.logs, ...newLogs],
  };

  const endCheck = finalizeIfEnded(nextPlayer, nextState);
  return {
    player: endCheck.player,
    state: endCheck.state,
    popups,
    vfx,
    events,
    leveledUp: endCheck.leveledUp,
  };
}

/** End player's turn and launch the enemy phase (with animated movement & attacks). */
export function endPlayerTurn(player: Player, state: CombatState): TurnResolutionResult {
  if (!state.active || state.phase !== 'combat') {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false };
  }
  if (state.pendingReaction) {
    return { player, state, popups: [], vfx: [], events: [], leveledUp: false, error: 'Scegli prima la tua Reazione.' };
  }
  const nextEnemies = state.enemies.map((e) => ({ ...e, cooldowns: { ...e.cooldowns } }));
  const newLogs: CombatLogEntry[] = [];
  const popups: FloatingText[] = [];
  const vfx: CombatVfx[] = [];
  const maintRes = tickMaintenanceOnce(player, state, nextEnemies, [...state.effects], newLogs, popups, vfx, null);
  const removedPassMaint =
    state.maintenance && !maintRes.maintenance
      ? (state.persistentVfx || []).filter((pv) => pv.maintId === state.maintenance!.id)
      : [];
  const nextPersistentVfx =
    state.maintenance && !maintRes.maintenance
      ? (state.persistentVfx || []).filter((pv) => pv.maintId !== state.maintenance!.id)
      : state.persistentVfx || [];
  pushPersistentEndVfx(removedPassMaint, nextEnemies, state.playerPos, vfx);

  newLogs.push(
    makeLog('system', 'turn', state.round, [
      { text: player.name, bold: true, tone: 'actor' },
      { text: ' passa il turno.', tone: 'muted' },
    ])
  );

  const nextState: CombatState = {
    ...state,
    enemies: nextEnemies,
    effects: maintRes.effects,
    persistentVfx: nextPersistentVfx,
    maintenance: maintRes.maintenance,
    turnBudget: { ...state.turnBudget, maintTicked: maintRes.maintTicked },
    logs: [...state.logs, ...newLogs],
  };

  const endCheck = finalizeIfEnded(maintRes.player, nextState);
  if (endCheck.ended) {
    return {
      player: endCheck.player,
      state: endCheck.state,
      popups,
      vfx,
      events: [],
      leveledUp: endCheck.leveledUp,
    };
  }

  return runEnemyPhase(endCheck.player, endCheck.state, undefined, popups, vfx);
}
