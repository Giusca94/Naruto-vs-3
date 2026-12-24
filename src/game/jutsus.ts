import { CLAN_SKILL_TREES } from './clans';
import { computeFinalDamage, ELEMENT_OFFICIAL_NAMES } from './rules';
import type {
  ActionType,
  CombatVfx,
  ComputedJutsuStats,
  ElementName,
  GridPos,
  JutsuAreaShape,
  JutsuAreaSpec,
  JutsuDef,
  JutsuRoleTag,
  JutsuTacticalSpec,
  JutsuVfxSpec,
  Player,
  StatKey,
  Stats,
} from './types';

export const JUTSU_ROLE_LABELS: Record<JutsuRoleTag, string> = {
  offensiva: 'Offensiva',
  difensiva: 'Difensiva',
  controllo: 'Controllo',
  supporto: 'Supporto',
  esplorazione: 'Esplorazione',
};

export const ACTION_TYPE_LABELS: Record<ActionType, string> = {
  normal: 'Azione (PA)',
  movement: 'Movimento (PM)',
  reaction: 'Reazione (2 PA prestito)',
  utility: 'Esplorazione',
};

export function getJutsuActionType(j: JutsuDef): ActionType {
  if (j.utility) return 'utility';
  if (j.category === 'reaction' || j.category === 'shield') return 'reaction';
  if ((j.pmCost || 0) > 0 && (j.paCost || 0) === 0) return 'movement';
  return 'normal';
}

export function getJutsuPaCost(j: JutsuDef): number {
  if (j.utility) return 0;
  if (j.paCost !== undefined) return j.paCost;
  if (j.category === 'reaction' || j.category === 'shield') return 2;
  if (j.category === 'buff' || j.category === 'toggle' || j.category === 'heal') {
    return j.minLvl >= 9 ? 3 : 2;
  }
  if (j.category === 'debuff') return j.minLvl >= 8 ? 3 : 2;
  // offensive damage
  if (j.minLvl >= 10) return 4;
  if (j.minLvl >= 5) return 3;
  return 2;
}

export function getJutsuPmCost(j: JutsuDef): number {
  return j.pmCost || 0;
}

export function getJutsuRoles(j: JutsuDef): JutsuRoleTag[] {
  if (j.roles && j.roles.length > 0) return j.roles;
  if (j.utility) return ['esplorazione'];
  if (j.category === 'reaction' || j.category === 'shield') return ['difensiva'];
  if (j.category === 'debuff') {
    return (j.dotDmg || 0) > 0 ? ['controllo', 'offensiva'] : ['controllo'];
  }
  if (j.category === 'heal' || j.category === 'buff' || j.category === 'toggle') {
    return ['supporto'];
  }
  if (j.statusChance || j.statusId) return ['offensiva', 'controllo'];
  return ['offensiva'];
}

export function isSelfOrMeleeRange(rangeStr?: string): boolean {
  const raw = (rangeStr || '').toLowerCase();
  return (
    raw.includes('(0m)') ||
    raw.includes('(2m)') ||
    raw.includes('personale') ||
    raw.includes('sé stesso') ||
    raw.includes('se stesso')
  );
}

const JUTSU_AREA_MAP: Record<string, JutsuAreaSpec> = {
  // ---- Cono a gradini (1 -> 3 -> 5 caselle perpendicolari) ----
  tai_asakujaku: { shape: 'CONO_GRADINI', radiusCells: 3, anchor: 'origin' },
  el_fire_5: { shape: 'CONO_GRADINI', radiusCells: 3, anchor: 'origin' },
  el_water_3: { shape: 'CONO_GRADINI', radiusCells: 3, anchor: 'origin' },
  yu_1: { shape: 'CONO_GRADINI', radiusCells: 2, anchor: 'origin' },
  te_1: { shape: 'CONO_GRADINI', radiusCells: 2, anchor: 'origin' },
  sl_1: { shape: 'CONO_GRADINI', radiusCells: 2, anchor: 'origin' },

  // ---- Linea ortogonale ----
  el_fire_4: { shape: 'LINEA', radiusCells: 4, anchor: 'origin' },
  el_water_2: { shape: 'LINEA', radiusCells: 4, anchor: 'origin' },
  el_wind_2: { shape: 'LINEA', radiusCells: 3, anchor: 'origin' },
  el_light_2: { shape: 'LINEA', radiusCells: 3, anchor: 'origin' },
  hy_4: { shape: 'LINEA', radiusCells: 3, anchor: 'origin' },
  ya_1: { shape: 'LINEA', radiusCells: 3, anchor: 'origin' },
  na_1: { shape: 'LINEA', radiusCells: 4, anchor: 'origin' },
  ju_1: { shape: 'LINEA', radiusCells: 4, anchor: 'origin' },
  in_1: { shape: 'LINEA', radiusCells: 2, anchor: 'origin' },
  ak_1: { shape: 'LINEA', radiusCells: 3, anchor: 'origin' },
  uz_1: { shape: 'LINEA', radiusCells: 3, anchor: 'origin' },

  // ---- Linea perpendicolare ----
  el_water_wall: { shape: 'LINEA_PERP', radiusCells: 1, anchor: 'target' },
  el_earth_wall: { shape: 'LINEA_PERP', radiusCells: 1, anchor: 'target' },
  el_earth_4: { shape: 'LINEA_PERP', radiusCells: 2, anchor: 'target' },
  el_fire_2: { shape: 'LINEA_PERP', radiusCells: 1, anchor: 'target' },
  nin_shuriken_bunshin: { shape: 'LINEA_PERP', radiusCells: 1, anchor: 'target' },
  kuchiyose_gamabunta: { shape: 'LINEA_PERP', radiusCells: 1, anchor: 'target' },

  // ---- Croce ----
  el_earth_2: { shape: 'CROCE', radiusCells: 2, anchor: 'target' },
  el_fire_3: { shape: 'CROCE', radiusCells: 2, anchor: 'target' },
  el_light_5: { shape: 'CROCE', radiusCells: 2, anchor: 'target' },
  kuchiyose: { shape: 'CROCE', radiusCells: 1, anchor: 'target' },
  se_2: { shape: 'CROCE', radiusCells: 2, anchor: 'target' },
  ba_1: { shape: 'CROCE', radiusCells: 1, anchor: 'target' },
  sa_2: { shape: 'CROCE', radiusCells: 1, anchor: 'target' },
  uc_3: { shape: 'CROCE', radiusCells: 1, anchor: 'target' },
  ya_2: { shape: 'CROCE', radiusCells: 2, anchor: 'target' },
  ab_1: { shape: 'CROCE', radiusCells: 1, anchor: 'target' },
  km_1: { shape: 'CROCE', radiusCells: 1, anchor: 'target' },

  // ---- Rombo ----
  el_water_mist: { shape: 'ROMBO', radiusCells: 3, anchor: 'target' },
  el_wind_vortex: { shape: 'ROMBO', radiusCells: 1, anchor: 'target' },
  el_wind_3: { shape: 'ROMBO', radiusCells: 2, anchor: 'target' },
  nehan_shoja: { shape: 'ROMBO', radiusCells: 2, anchor: 'target' },
  gen_kokuangyo: { shape: 'ROMBO', radiusCells: 3, anchor: 'target' },
  kuchiyose_katsuyu: { shape: 'ROMBO', radiusCells: 2, anchor: 'origin' },

  // ---- Anello ----
  el_light_3: { shape: 'ANELLO', radiusCells: 2, minRadiusCells: 1, anchor: 'origin', excludeOrigin: true },
  yu_2: { shape: 'ANELLO', radiusCells: 2, minRadiusCells: 2, anchor: 'target' },
  hy_3: { shape: 'ANELLO', radiusCells: 1, minRadiusCells: 1, anchor: 'origin', excludeOrigin: true },
};

const JUTSU_RANGE_OVERRIDES: Record<string, { min: number; max?: number; los: boolean; linear: boolean }> = {
  bunshin: { min: 0, max: 0, los: false, linear: false },
  kawarimi: { min: 0, max: 0, los: false, linear: false },
  henge: { min: 0, max: 0, los: false, linear: false },
  water_walk: { min: 0, max: 0, los: false, linear: false },
  kai: { min: 0, max: 0, los: false, linear: false },
  konoha_senpu: { min: 1, max: 1, los: true, linear: true },
  tai_goken: { min: 1, max: 1, los: true, linear: true },
  shishi_rendan: { min: 1, max: 1, los: true, linear: true },
  omote_renge: { min: 1, max: 1, los: true, linear: true },
  inner_gates: { min: 0, max: 0, los: false, linear: false },
  tai_asakujaku: { min: 1, max: 4, los: true, linear: true },
  kage_bunshin: { min: 0, max: 0, los: false, linear: false },
  nin_shuriken_bunshin: { min: 2, max: 7, los: true, linear: false },
  rasengan: { min: 1, max: 1, los: true, linear: true },
  kuchiyose: { min: 1, max: 5, los: false, linear: false },
  kuchiyose_gamabunta: { min: 2, max: 6, los: false, linear: false },
  kuchiyose_manda: { min: 2, max: 6, los: false, linear: false },
  kuchiyose_katsuyu: { min: 0, max: 0, los: false, linear: false },
  kokohi: { min: 2, max: 6, los: true, linear: false },
  magen_jubaku: { min: 1, max: 6, los: true, linear: false },
  nehan_shoja: { min: 2, max: 7, los: false, linear: false },
  gen_kokuangyo: { min: 2, max: 8, los: false, linear: false },
  iryo_mystic_palm: { min: 0, max: 2, los: true, linear: false },
  iryo_cherry_impact: { min: 1, max: 1, los: true, linear: true },
  iryo_deep_cure: { min: 0, max: 2, los: true, linear: false },
  iryo_byakugo: { min: 0, max: 0, los: false, linear: false },
  iryo_byakugo_awakened: { min: 0, max: 0, los: false, linear: false },

  el_fire_1: { min: 2, max: 6, los: true, linear: true },
  el_fire_2: { min: 2, max: 7, los: true, linear: false },
  el_fire_3: { min: 2, max: 6, los: false, linear: false },
  el_fire_4: { min: 2, max: 8, los: true, linear: true },
  el_fire_5: { min: 1, max: 4, los: true, linear: true },

  el_water_1: { min: 1, max: 6, los: true, linear: true },
  el_water_mist: { min: 1, max: 8, los: false, linear: false },
  el_water_wall: { min: 0, max: 0, los: false, linear: false },
  el_water_prison: { min: 1, max: 1, los: true, linear: true },
  el_water_2: { min: 2, max: 8, los: true, linear: true },
  el_water_3: { min: 1, max: 4, los: true, linear: true },

  el_wind_1: { min: 1, max: 6, los: true, linear: true },
  el_wind_buff: { min: 0, max: 0, los: false, linear: false },
  el_wind_2: { min: 2, max: 8, los: true, linear: true },
  el_wind_vortex: { min: 2, max: 6, los: true, linear: false },
  el_wind_3: { min: 3, max: 9, los: true, linear: false },

  el_earth_wall: { min: 0, max: 0, los: false, linear: false },
  el_earth_1: { min: 1, max: 6, los: false, linear: false },
  el_earth_2: { min: 2, max: 7, los: false, linear: false },
  el_earth_3: { min: 2, max: 6, los: true, linear: true },
  el_earth_4: { min: 2, max: 8, los: false, linear: false },

  el_light_1: { min: 1, max: 1, los: true, linear: true },
  el_light_2: { min: 1, max: 5, los: true, linear: true },
  el_light_3: { min: 0, max: 0, los: false, linear: false },
  el_light_4: { min: 2, max: 7, los: true, linear: true },
  el_light_5: { min: 3, max: 9, los: false, linear: false },

  uc_1: { min: 0, max: 0, los: false, linear: false },
  uc_2: { min: 2, max: 6, los: true, linear: false },
  uc_3: { min: 2, max: 8, los: true, linear: false },
  uc_4: { min: 0, max: 0, los: false, linear: false },
  hy_1: { min: 0, max: 0, los: false, linear: false },
  hy_2: { min: 1, max: 1, los: true, linear: true },
  hy_3: { min: 0, max: 0, los: false, linear: false },
  hy_4: { min: 1, max: 5, los: true, linear: true },
  se_1: { min: 1, max: 6, los: false, linear: false },
  se_2: { min: 2, max: 7, los: false, linear: false },
  yu_1: { min: 1, max: 5, los: true, linear: true },
  yu_2: { min: 2, max: 6, los: true, linear: false },
  na_1: { min: 1, max: 5, los: true, linear: true },
  na_2: { min: 1, max: 6, los: true, linear: false },
  ya_1: { min: 2, max: 6, los: true, linear: true },
  ya_2: { min: 2, max: 7, los: false, linear: false },
  ak_1: { min: 1, max: 4, los: true, linear: true },
  in_1: { min: 1, max: 4, los: true, linear: true },
  ab_1: { min: 2, max: 6, los: false, linear: false },
  uz_1: { min: 1, max: 6, los: true, linear: true },
  sa_1: { min: 0, max: 0, los: false, linear: false },
  sa_2: { min: 2, max: 8, los: false, linear: false },
  ma_1: { min: 2, max: 6, los: true, linear: false },
  te_1: { min: 1, max: 5, los: true, linear: true },
  ho_1: { min: 0, max: 0, los: false, linear: false },
  ka_1: { min: 1, max: 1, los: true, linear: true },
  yo_1: { min: 0, max: 0, los: false, linear: false },
  ch_1: { min: 2, max: 6, los: true, linear: false },
  ba_1: { min: 2, max: 7, los: false, linear: false },
  km_1: { min: 2, max: 6, los: false, linear: false },
  sl_1: { min: 1, max: 4, los: false, linear: true },
  ju_1: { min: 1, max: 5, los: true, linear: true },
  fu_1: { min: 2, max: 8, los: true, linear: true },
  ta_1: { min: 0, max: 0, los: false, linear: false },
  ku_1: { min: 0, max: 0, los: false, linear: false },
};

const JUTSU_VFX_MAP: Record<string, JutsuVfxSpec> = {
  el_water_mist: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 65 },
  el_fire_3: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 65 },
  el_earth_2: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 70 },
  el_earth_1: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 0 },
  nehan_shoja: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 75 },
  na_1: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 60 },
  ba_1: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 60 },
  sl_1: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 65 },
  uc_3: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 70 },
  water_walk: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 0 },
  kuchiyose: { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: 70 },
  kuchiyose_katsuyu: { strategy: 'MACRO-SPRITE', zLayer: 'GROUND', staggerMs: 0 },

  el_water_wall: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 45 },
  el_earth_wall: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 45 },
  el_water_prison: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  el_wind_buff: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  el_earth_4: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 65 },
  kokohi: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  magen_jubaku: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  gen_kokuangyo: { strategy: 'MACRO-SPRITE', zLayer: 'DUAL', staggerMs: 0 },
  yu_2: { strategy: 'MACRO-SPRITE', zLayer: 'DUAL', staggerMs: 0 },
  se_1: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  se_2: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 70 },
  uc_4: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  sa_1: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  sa_2: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 60 },
  yo_1: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  uz_1: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 55 },
  ch_1: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  inner_gates: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  iryo_byakugo: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  iryo_byakugo_awakened: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  hy_3: { strategy: 'MACRO-SPRITE', zLayer: 'DUAL', staggerMs: 0 },
  ho_1: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },
  ku_1: { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: 0 },

  el_wind_vortex: { strategy: 'MACRO-SPRITE', zLayer: 'FRONT', staggerMs: 0 },
  el_wind_3: { strategy: 'MACRO-SPRITE', zLayer: 'FRONT', staggerMs: 0 },
  el_light_3: { strategy: 'MACRO-SPRITE', zLayer: 'FRONT', staggerMs: 0 },
  ya_2: { strategy: 'MACRO-SPRITE', zLayer: 'FRONT', staggerMs: 0 },
};

export function getJutsuAreaSpec(j: JutsuDef): JutsuAreaSpec | null {
  if (j.area) return j.area;
  return JUTSU_AREA_MAP[j.id] || null;
}

export function getJutsuTacticalSpec(j: JutsuDef, finalRangeStr?: string): JutsuTacticalSpec {
  const area = getJutsuAreaSpec(j);
  const pattern: JutsuAreaShape = area ? area.shape : 'SINGLE';
  const ov = JUTSU_RANGE_OVERRIDES[j.id];
  const raw = finalRangeStr || j.range || '';
  const mMatch = raw.match(/(\d+)m/);
  const baseMax = mMatch ? Math.floor(parseInt(mMatch[1], 10) / 2) : 0;

  const origMatch = (j.range || '').match(/(\d+)m/);
  const origMax = origMatch ? Math.floor(parseInt(origMatch[1], 10) / 2) : 0;
  const masteryBonusCells = Math.max(0, baseMax - origMax);

  if (ov) {
    const maxCells =
      ov.max === 0
        ? 0
        : ov.max !== undefined
        ? ov.max + masteryBonusCells
        : baseMax;
    return {
      pattern,
      minRangeCells: ov.min,
      maxRangeCells: maxCells,
      requiresLoS: ov.los,
      linearCast: ov.linear,
    };
  }

  return {
    pattern,
    minRangeCells: baseMax <= 1 ? baseMax : 1,
    maxRangeCells: baseMax,
    requiresLoS: baseMax > 0,
    linearCast: pattern === 'LINEA' || pattern === 'CONO_GRADINI',
  };
}

export function getJutsuVfxSpec(j: JutsuDef): JutsuVfxSpec {
  const mapped = JUTSU_VFX_MAP[j.id];
  if (mapped) return mapped;
  const area = getJutsuAreaSpec(j);
  const staggerMs = area && area.shape !== 'SINGLE' ? 65 : 0;
  return { strategy: 'PER-CELLA', zLayer: 'FRONT', staggerMs };
}

export function getVfxSpecByKind(kind: CombatVfx['kind']): JutsuVfxSpec {
  switch (kind) {
    case 'water_mist':
    case 'fire_ash':
    case 'earth_swamp':
    case 'gen_nirvana':
    case 'earth_headhunter':
    case 'water_wave':
      return { strategy: 'PER-CELLA', zLayer: 'GROUND', staggerMs: kind === 'earth_headhunter' ? 0 : 65 };
    case 'water_wall':
    case 'earth_wall':
    case 'water_prison':
    case 'wind_veil':
    case 'earth_pillars':
    case 'gen_kokohi':
    case 'gen_jubaku':
      return { strategy: 'PER-CELLA', zLayer: 'DUAL', staggerMs: kind === 'earth_pillars' ? 65 : 0 };
    case 'gen_darkness':
    case 'ice_mirrors':
      return { strategy: 'MACRO-SPRITE', zLayer: 'DUAL', staggerMs: 0 };
    case 'wind_vortex':
    case 'rasenshuriken':
      return { strategy: 'MACRO-SPRITE', zLayer: 'FRONT', staggerMs: 0 };
    default:
      return { strategy: 'PER-CELLA', zLayer: 'FRONT', staggerMs: 60 };
  }
}

export function formatAreaLabel(spec: JutsuAreaSpec): string {
  switch (spec.shape) {
    case 'SINGLE': return 'Singola (1)';
    case 'LINEA': return `Linea ${spec.radiusCells}`;
    case 'CROCE': return `Croce ${spec.radiusCells}`;
    case 'ROMBO': return `Rombo ${spec.radiusCells}`;
    case 'ANELLO':
      return spec.minRadiusCells && spec.minRadiusCells < spec.radiusCells
        ? `Anello ${spec.minRadiusCells}–${spec.radiusCells}`
        : `Anello ${spec.radiusCells}`;
    case 'CONO_GRADINI':
      return spec.radiusCells >= 3 ? 'Cono 1→3→5' : 'Cono 1→3';
    case 'LINEA_PERP':
      return `Muro ${spec.radiusCells * 2 + 1}`;
  }
}

export function formatTargetLabel(j: JutsuDef): string {
  const t = (j.targets || '').toLowerCase();
  if (t.includes('area') || t.includes('multi')) return 'Multiplo';
  if (t.includes('squadra')) return 'Squadra';
  if (t.includes('alleato')) return 'Sé / Alleato';
  if (t.includes('sé stesso') || t.includes('se stesso')) return 'Sé stesso';
  const area = getJutsuAreaSpec(j);
  if (area && area.shape !== 'SINGLE') return formatAreaLabel(area);
  return 'Singolo';
}

export function formatRangeDisplay(j: JutsuDef, finalRange: string): string {
  const tac = getJutsuTacticalSpec(j, finalRange);
  const spec = getJutsuAreaSpec(j);
  const rangeTxt =
    tac.maxRangeCells === 0
      ? '0c'
      : tac.minRangeCells === tac.maxRangeCells
      ? `${tac.minRangeCells}c`
      : `${tac.minRangeCells}–${tac.maxRangeCells}c`;
  if (spec && spec.shape !== 'SINGLE') {
    const areaTxt = formatAreaLabel(spec);
    return tac.maxRangeCells === 0 ? areaTxt : `${rangeTxt} · ${areaTxt}`;
  }
  return tac.maxRangeCells === 0 ? 'Personale' : `${rangeTxt}`;
}

export function getAreaCells(
  origin: GridPos,
  center: GridPos,
  spec: JutsuAreaSpec,
  cols: number,
  rows: number
): GridPos[] {
  const r = spec.radiusCells;
  const out: GridPos[] = [];
  const seen = new Set<string>();
  const inBounds = (x: number, y: number) => x >= 0 && x < cols && y >= 0 && y < rows;
  const push = (x: number, y: number) => {
    if (!inBounds(x, y)) return;
    if (spec.excludeOrigin && x === origin.x && y === origin.y) return;
    const k = `${x},${y}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ x, y });
  };

  const vx = center.x - origin.x;
  const vy = center.y - origin.y;
  let dx = 0;
  let dy = 0;
  if (Math.abs(vx) >= Math.abs(vy)) {
    dx = vx < 0 ? -1 : 1;
  } else {
    dy = vy < 0 ? -1 : 1;
  }
  const px = -dy;
  const py = dx;
  const base = spec.anchor === 'origin' ? origin : center;

  switch (spec.shape) {
    case 'SINGLE': {
      push(center.x, center.y);
      return out;
    }
    case 'LINEA': {
      if (spec.anchor === 'origin') {
        for (let i = 1; i <= r; i++) push(origin.x + dx * i, origin.y + dy * i);
      } else {
        for (let i = 0; i < r; i++) push(center.x + dx * i, center.y + dy * i);
      }
      return out;
    }
    case 'LINEA_PERP': {
      for (let k = -r; k <= r; k++) push(center.x + px * k, center.y + py * k);
      return out;
    }
    case 'CROCE': {
      push(base.x, base.y);
      for (let i = 1; i <= r; i++) {
        push(base.x + i, base.y);
        push(base.x - i, base.y);
        push(base.x, base.y + i);
        push(base.x, base.y - i);
      }
      return out;
    }
    case 'ROMBO': {
      for (let step = 0; step <= r; step++) {
        for (let ddx = -step; ddx <= step; ddx++) {
          const rem = step - Math.abs(ddx);
          push(base.x + ddx, base.y + rem);
          if (rem > 0) push(base.x + ddx, base.y - rem);
        }
      }
      return out;
    }
    case 'ANELLO': {
      const minR = spec.minRadiusCells ?? r;
      for (let step = minR; step <= r; step++) {
        for (let ddx = -step; ddx <= step; ddx++) {
          const rem = step - Math.abs(ddx);
          push(base.x + ddx, base.y + rem);
          if (rem > 0) push(base.x + ddx, base.y - rem);
        }
      }
      return out;
    }
    case 'CONO_GRADINI': {
      for (let step = 0; step < r; step++) {
        const dist = step + 1;
        for (let w = -step; w <= step; w++) {
          push(origin.x + dx * dist + px * w, origin.y + dy * dist + py * w);
        }
      }
      return out;
    }
  }
}

/**
 * Calibrazione Dofus/Wakfu (100 PV / 100 PC / 6 PA / 3 PM):
 * - Offensivi: ~2.5-3 danni base/PA + +3 danni base ogni 10 PC consumati (Taijutsu base 0-5 PC).
 * - Cure e Scudi: ~2 PV/PA base + scaling moderato su Ninjutsu/Vitalità.
 * - Genjutsu: ZERO danni diretti all'impatto; Controllo (-PA/-PM/-Portata, cap 2) o Logoramento (DoT 2-3t).
 * - Reazioni: consumano 2 PA in prestito dal turno successivo.
 */
export const BASIC_JUTSUS: JutsuDef[] = [
  {
    id: 'bunshin',
    name: 'Moltiplicazione del Corpo (Bunshin)',
    type: 'nin',
    category: 'reaction',
    roles: ['difensiva'],
    academyLesson: 0,
    minLvl: 1,
    costRyo: 0,
    paCost: 2,
    chakra: 8,
    cooldown: 3,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    bonusStat: 'defAll',
    bonusVal: 2,
    duration: 1,
    formulaText: 'Reazione (2 PA in prestito · 8 PC): +8% Res. Fisica e +6% Res. Elementali',
    desc: 'Crea copie illusorie intangibili nel turno nemico prendendo in prestito 2 PA dal turno successivo.',
  },
  {
    id: 'kawarimi',
    name: 'Sostituzione del Corpo (Kawarimi)',
    type: 'nin',
    category: 'reaction',
    roles: ['difensiva'],
    academyLesson: 1,
    minLvl: 1,
    costRyo: 50,
    paCost: 2,
    chakra: 10,
    cooldown: 2,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    bonusStat: 'defAll',
    bonusVal: 2,
    duration: 1,
    formulaText: 'Reazione (2 PA in prestito · 10 PC): Teletrasporto 1c + bonus difensivo',
    desc: 'Ti scambi con un tronco un istante prima dell’impatto prendendo in prestito 2 PA dal prossimo turno.',
  },
  {
    id: 'henge',
    name: 'Trasformazione (Henge no Jutsu)',
    type: 'nin',
    category: 'buff',
    utility: true,
    utilityTag: 'deception',
    utilityBonus: 2,
    academyLesson: 1,
    minLvl: 1,
    costRyo: 50,
    paCost: 0,
    chakra: 8,
    cooldown: 0,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    formulaText: 'Esplorazione: +2 alle prove di Inganno, Travestimento e Persuasione',
    desc: "Muta il tuo aspetto per assumere l'identità di un'altra persona e superare posti di blocco.",
  },
  {
    id: 'water_walk',
    name: "Camminata sull'Acqua (Suimen Hokō)",
    type: 'nin',
    category: 'buff',
    utility: true,
    utilityTag: 'mobility',
    utilityBonus: 2,
    academyLesson: 2,
    minLvl: 1,
    costRyo: 60,
    paCost: 0,
    chakra: 8,
    cooldown: 0,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    formulaText: 'Esplorazione: +2 alle prove di Agilità, Scalata e Attraversamento',
    desc: "Concentra il chakra sotto i piedi per camminare sull'acqua e su superfici verticali.",
  },
  {
    id: 'kai',
    name: 'Liberazione (Kai)',
    type: 'gen',
    category: 'heal',
    roles: ['supporto'],
    academyLesson: 3,
    minLvl: 1,
    costRyo: 80,
    paCost: 2,
    chakra: 12,
    cooldown: 2,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    baseHeal: 4,
    healStat: 'gen',
    healMult: 0.4,
    cleanse: true,
    formulaText: '2 PA · 12 PC · Dissolve Genjutsu e tutti gli Status Negativi (+4 PV)',
    desc: 'Interrompe bruscamente il flusso del chakra per spezzare illusioni, paralisi e malus.',
  },
  {
    id: 'konoha_senpu',
    name: 'Vortice della Foglia (Konoha Senpū)',
    type: 'tai',
    category: 'damage',
    minLvl: 1,
    costRyo: 100,
    paCost: 2,
    chakra: 4,
    cooldown: 1,
    range: 'Contatto (2m)',
    targets: 'Singolo',
    baseDmg: 7,
    scaleStat: 'tai',
    pushCells: 1,
    formulaText: '2 PA · 4 PC · Base 7 · Taijutsu · Spinta 1c',
    desc: "Calcio rotante ad alta velocità che travolge e respinge l'avversario di 1 casella.",
  },
  {
    id: 'tai_goken',
    name: 'Pugno Forte (Gōken)',
    type: 'tai',
    category: 'damage',
    reqJutsu: 'konoha_senpu',
    minLvl: 2,
    costRyo: 160,
    paCost: 2,
    chakra: 5,
    cooldown: 1,
    range: 'Contatto (2m)',
    targets: 'Singolo',
    baseDmg: 8,
    scaleStat: 'tai',
    formulaText: '2 PA · 5 PC · Base 8 · Taijutsu',
    desc: 'Colpo diretto caricato con tutta la forza fisica per spezzare la guardia nemica.',
  },
  {
    id: 'shishi_rendan',
    name: 'Raffica del Leone (Shishi Rendan)',
    type: 'tai',
    category: 'damage',
    reqJutsu: 'tai_goken',
    minLvl: 4,
    costRyo: 280,
    paCost: 3,
    chakra: 12,
    cooldown: 2,
    range: 'Contatto (2m)',
    targets: 'Singolo',
    baseDmg: 12,
    scaleStat: 'tai',
    formulaText: '3 PA · 12 PC · Base 12 · Taijutsu',
    desc: 'Combinazione acrobatica di colpi aerei che scaglia il bersaglio violentemente al suolo.',
  },
  {
    id: 'omote_renge',
    name: 'Loto Frontale (Omote Renge)',
    type: 'tai',
    category: 'damage',
    reqJutsu: 'shishi_rendan',
    minLvl: 7,
    costRyo: 580,
    paCost: 3,
    chakra: 20,
    cooldown: 3,
    range: 'Contatto (2m)',
    targets: 'Singolo',
    baseDmg: 15,
    scaleStat: 'tai',
    formulaText: '3 PA · 20 PC · Base 15 · Taijutsu',
    desc: 'Apre la Prima Porta Interna per avvolgere il nemico nelle bende e schiantarlo in picchiata.',
  },
  {
    id: 'inner_gates',
    name: 'Apertura Porte Interne (Hachimon)',
    type: 'tai',
    category: 'buff',
    concentration: true,
    reqJutsu: 'omote_renge',
    minLvl: 10,
    costRyo: 980,
    paCost: 2,
    chakra: 24,
    cooldown: 5,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    bonusStat: 'speedAndHit',
    bonusVal: 2,
    duration: 3,
    formulaText: '2 PA · 24 PC · +1 PM e +6% Critico (3t)',
    desc: 'Rimuove i limitatori del chakra nel corpo moltiplicando velocità e colpi critici.',
  },
  {
    id: 'tai_asakujaku',
    name: 'Sesta Porta: Pavone del Mattino',
    type: 'tai',
    category: 'damage',
    reqJutsu: 'inner_gates',
    minLvl: 13,
    costRyo: 1500,
    paCost: 4,
    chakra: 30,
    cooldown: 4,
    range: 'Medio (14m)',
    targets: 'Multi-bersaglio (Area)',
    baseDmg: 20,
    scaleStat: 'tai',
    formulaText: '4 PA · 30 PC · Base 20 · Cono 1→3→5',
    desc: "Scatena una raffica di pugni così veloci da incendiare l'aria a ventaglio sull'arena.",
  },
  {
    id: 'kage_bunshin',
    name: 'Moltiplicazione Superiore (Kage Bunshin)',
    type: 'nin',
    category: 'buff',
    roles: ['supporto'],
    concentration: true,
    reqJutsu: 'bunshin',
    minLvl: 3,
    costRyo: 250,
    paCost: 2,
    chakra: 14,
    cooldown: 3,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    bonusStat: 'hit',
    bonusVal: 2,
    duration: 3,
    formulaText: '2 PA · 14 PC · +8% Critico con cloni solidi (3t)',
    desc: 'Materializza cloni solidi che coordinano gli attacchi al tuo fianco aumentando il Critico.',
  },
  {
    id: 'nin_shuriken_bunshin',
    name: 'Moltiplicazione degli Shuriken',
    type: 'nin',
    category: 'damage',
    reqJutsu: 'kage_bunshin',
    minLvl: 4,
    costRyo: 320,
    paCost: 2,
    chakra: 14,
    cooldown: 2,
    range: 'Lungo (18m)',
    targets: 'Multi-bersaglio (Area)',
    baseDmg: 10,
    scaleStat: 'mnd',
    formulaText: '2 PA · 14 PC · Base 10 · Bukijutsu · Muro 3',
    desc: "Duplica a mezz'aria un singolo shuriken in una pioggia metallica inarrestabile.",
  },
  {
    id: 'rasengan',
    name: 'Rasengan (Sfera Spirale)',
    type: 'nin',
    category: 'damage',
    reqJutsu: 'kage_bunshin',
    minLvl: 6,
    costRyo: 620,
    paCost: 3,
    chakra: 20,
    cooldown: 2,
    range: 'Contatto (2m)',
    targets: 'Singolo',
    baseDmg: 15,
    scaleStat: 'nin',
    formulaText: '3 PA · 20 PC · Base 15 · Ninjutsu',
    desc: 'Concentra chakra rotante ad altissima densità nel palmo della mano con impatto devastante.',
  },
  {
    id: 'kuchiyose',
    name: 'Tecnica del Richiamo (Base)',
    type: 'nin',
    category: 'damage',
    minLvl: 6,
    costRyo: 540,
    paCost: 3,
    chakra: 20,
    cooldown: 3,
    range: 'Medio (14m)',
    targets: 'Multi-bersaglio (Area)',
    baseDmg: 14,
    scaleStat: 'nin',
    formulaText: '3 PA · 20 PC · Base 14 · Croce 1',
    desc: 'Sigillo di sangue sul terreno per evocare un alleato animale che travolge i nemici.',
  },
  {
    id: 'kuchiyose_gamabunta',
    name: 'Evocazione: Gamabunta',
    type: 'nin',
    category: 'damage',
    reqJutsu: 'kuchiyose',
    minLvl: 9,
    costRyo: 980,
    paCost: 4,
    chakra: 26,
    cooldown: 4,
    range: 'Lungo (22m)',
    targets: 'Multi-bersaglio (Area)',
    baseDmg: 19,
    scaleStat: 'nin',
    formulaText: '4 PA · 26 PC · Base 19 · Muro 3',
    desc: "Evoca il Boss dei Rospi del Monte Myōboku che abbatte la sua gigantesca lama sull'arena.",
  },
  {
    id: 'kuchiyose_manda',
    name: 'Evocazione: Manda',
    type: 'nin',
    category: 'damage',
    reqJutsu: 'kuchiyose',
    minLvl: 9,
    costRyo: 980,
    paCost: 4,
    chakra: 26,
    cooldown: 4,
    range: 'Medio (16m)',
    targets: 'Singolo',
    baseDmg: 20,
    scaleStat: 'nin',
    formulaText: '4 PA · 26 PC · Base 20 · Ninjutsu',
    desc: 'Evoca il colossale serpente della Grotta Ryūchi per stritolare e azzannare il bersaglio.',
  },
  {
    id: 'kuchiyose_katsuyu',
    name: 'Evocazione: Katsuyu',
    type: 'nin',
    category: 'heal',
    reqJutsu: 'kuchiyose',
    minLvl: 9,
    costRyo: 980,
    paCost: 3,
    chakra: 22,
    cooldown: 4,
    range: 'Lungo (20m)',
    targets: 'Squadra',
    baseHeal: 12,
    healStat: 'nin',
    healMult: 0.4,
    cleanse: true,
    formulaText: '3 PA · 22 PC · Cura ~12 PV + Purifica Status (Rombo 2)',
    desc: 'Evoca la lumaca regina della Foresta Shikkotsu che trasferisce chakra curativo e rimuove ogni malus.',
  },
  // ---- GENJUTSU: 0 danni diretti all'impatto ----
  {
    id: 'kokohi',
    name: 'Illusione del Falso Ambiente (Kokohi)',
    type: 'gen',
    category: 'debuff',
    roles: ['controllo'],
    minLvl: 2,
    costRyo: 150,
    paCost: 2,
    chakra: 12,
    cooldown: 2,
    range: 'Medio (14m)',
    targets: 'Singolo',
    statusId: 'blinded',
    saveStat: 'gen',
    duration: 2,
    formulaText: '2 PA · 12 PC · Controllo (0 danni) · Accecato (-3 Portata, 2t)',
    desc: 'Distorce la percezione dello spazio impedendo al nemico di colpire a distanza (Res. Mentale).',
  },
  {
    id: 'magen_jubaku',
    name: "Prigione dell'Albero (Jubaku Satsu)",
    type: 'gen',
    category: 'debuff',
    roles: ['controllo'],
    reqJutsu: 'kokohi',
    minLvl: 5,
    costRyo: 450,
    paCost: 2,
    chakra: 16,
    cooldown: 3,
    range: 'Medio (14m)',
    targets: 'Singolo',
    statusId: 'immobilized',
    pmLoss: 2,
    pullCells: 1,
    saveStat: 'gen',
    duration: 2,
    formulaText: '2 PA · 16 PC · Controllo (0 danni) · -2 PM, Immobile e Attrazione 1c',
    desc: 'Intrappola la mente del nemico avvolgendolo in radici illusorie (Res. Mentale).',
  },
  {
    id: 'nehan_shoja',
    name: 'Tempio del Nirvana (Nehan Shōja)',
    type: 'gen',
    category: 'debuff',
    roles: ['controllo', 'offensiva'],
    reqJutsu: 'magen_jubaku',
    minLvl: 9,
    costRyo: 980,
    paCost: 3,
    chakra: 22,
    cooldown: 4,
    range: 'Lungo (18m)',
    targets: 'Multi-bersaglio (Area)',
    statusId: 'paralyzed',
    apLoss: 2,
    dotDmg: 4,
    saveStat: 'gen',
    duration: 2,
    formulaText: '3 PA · 22 PC · Logoramento/Controllo (0 imp.) · -2 PA + DoT 4/t · Glifo',
    desc: 'Pioggia di piume illusorie: sottrae fino a 2 PA e logora mentalmente chi resta nel glifo.',
    glyphSpec: {
      kind: 'nirvana',
      name: 'Tempio del Nirvana',
      duration: 3,
      auraStatusId: 'in_nirvana',
      apPenalty: 1,
      color: 'rgba(192, 132, 252, 0.24)',
      borderColor: 'rgba(216, 180, 254, 0.85)',
      effectSummary: '-1 PA finché resti nell’area',
    },
  },
  {
    id: 'gen_kokuangyo',
    name: "Prigione dell'Oscurità Infinita",
    type: 'gen',
    category: 'debuff',
    roles: ['controllo', 'offensiva'],
    reqJutsu: 'nehan_shoja',
    minLvl: 12,
    costRyo: 1450,
    paCost: 3,
    chakra: 28,
    cooldown: 4,
    range: 'Lungo (20m)',
    targets: 'Multi-bersaglio (Area)',
    statusId: 'blinded',
    pmLoss: 2,
    dotDmg: 5,
    saveStat: 'gen',
    duration: 3,
    formulaText: '3 PA · 28 PC · Logoramento/Controllo (0 imp.) · -3 Portata, -2 PM, DoT 5/t · Glifo',
    desc: 'Buio impenetrabile che blocca la Linea di Vista e logora la mente di chi resta nell’area.',
    glyphSpec: {
      kind: 'darkness',
      name: 'Oscurità Infinita',
      duration: 3,
      auraStatusId: 'in_darkness',
      blocksLoS: true,
      rangePenalty: 3,
      pmPenalty: 1,
      color: 'rgba(30, 27, 75, 0.52)',
      borderColor: 'rgba(129, 140, 248, 0.85)',
      effectSummary: '-3 Portata · -1 PM · Blocca LoS',
    },
  },
  // ---- IRYO NINJUTSU ----
  {
    id: 'iryo_mystic_palm',
    name: 'Palmo Mistico (Shōsen Jutsu)',
    type: 'nin',
    category: 'heal',
    minLvl: 1,
    costRyo: 110,
    paCost: 2,
    chakra: 10,
    cooldown: 2,
    range: 'Contatto (4m)',
    targets: 'Sé stesso o 1 Alleato',
    baseHeal: 6,
    healStat: 'nin',
    healMult: 0.4,
    formulaText: '2 PA · 10 PC · Cura base 6 PV (+Ninjutsu)',
    desc: 'Concentra chakra verde rigenerante sulle ferite per ripristinare i Punti Vita.',
  },
  {
    id: 'iryo_cherry_impact',
    name: 'Impatto Fiori di Ciliegio (Ōkashō)',
    type: 'tai',
    category: 'damage',
    reqJutsu: 'iryo_mystic_palm',
    minLvl: 3,
    costRyo: 260,
    paCost: 2,
    chakra: 10,
    cooldown: 2,
    range: 'Contatto (2m)',
    targets: 'Singolo',
    baseDmg: 9,
    scaleStat: 'tai',
    pushCells: 2,
    formulaText: '2 PA · 10 PC · Base 9 · Taijutsu · Spinta 2c',
    desc: 'Rilascia una scarica esplosiva nel pugno: scaglia via il bersaglio di 2 caselle.',
  },
  {
    id: 'iryo_deep_cure',
    name: 'Rigenerazione Cellulare & Antidoto',
    type: 'nin',
    category: 'heal',
    reqJutsu: 'iryo_mystic_palm',
    minLvl: 6,
    costRyo: 540,
    paCost: 3,
    chakra: 16,
    cooldown: 3,
    range: 'Contatto (4m)',
    targets: 'Sé stesso o 1 Alleato',
    baseHeal: 10,
    healStat: 'nin',
    healMult: 0.5,
    cleanse: true,
    formulaText: '3 PA · 16 PC · Cura base 10 PV + Rimuove Status',
    desc: 'Accelera la divisione cellulare curando ferite gravi ed eliminando veleni, ustioni e paralisi.',
  },
  {
    id: 'iryo_byakugo',
    name: 'Sigillo del Centinaio (Byakugō no In)',
    type: 'nin',
    category: 'buff',
    concentration: true,
    reqJutsu: 'iryo_deep_cure',
    minLvl: 10,
    costRyo: 1400,
    paCost: 3,
    chakra: 26,
    cooldown: 5,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    bonusStat: 'byakugo',
    bonusVal: 2,
    duration: 4,
    formulaText: '3 PA · 26 PC · +8% Crit, +8% Res. Fis, +6% Res. Elem, +6 PV/t (4t)',
    desc: 'Libera il rombo sulla fronte ottenendo rigenerazione vitale continua e difese potenziate.',
  },
  {
    id: 'iryo_byakugo_awakened',
    name: 'Arte della Rinascita: Marchi Neri',
    type: 'nin',
    category: 'buff',
    concentration: true,
    reqJutsu: 'iryo_byakugo',
    minLvl: 15,
    costRyo: 2800,
    paCost: 3,
    chakra: 32,
    cooldown: 6,
    range: 'Personale (0m)',
    targets: 'Sé stesso',
    bonusStat: 'byakugo',
    bonusVal: 3,
    duration: 4,
    formulaText: '3 PA · 32 PC · +12% Crit, +12% Res. Fis, +9% Res. Elem, +9 PV/t (4t)',
    desc: 'I marchi neri si espandono su tutto il corpo: rigenerazione cellulare istantanea e difese superiori.',
  },
];

export const ELEMENT_JUTSUS: JutsuDef[] = [
  // FUOCO (KATON)
  { id: 'el_fire_1', category: 'damage', reqElement: 'Fuoco', minLvl: 1, costRyo: 100, paCost: 2, chakra: 10, baseDmg: 9, scaleStat: 'nin', type: 'nin', range: 'Medio (12m)', targets: 'Singolo', name: 'Palla di Fuoco Suprema', formulaText: '2 PA · 10 PC · Base 9 · Katon', desc: 'Concentra chakra nel petto ed espelle una grande sfera di fiamme ardenti.' },
  { id: 'el_fire_2', reqJutsu: 'el_fire_1', category: 'damage', reqElement: 'Fuoco', minLvl: 3, costRyo: 250, paCost: 2, chakra: 16, baseDmg: 11, scaleStat: 'nin', type: 'nin', range: 'Lungo (18m)', targets: 'Multi-bersaglio (Area)', name: 'Fiamme della Fenice', formulaText: '2 PA · 16 PC · Base 11 · Katon · Muro 3', desc: 'Scaglia una raffica imprevedibile di sfere infuocate su più bersagli.' },
  {
    id: 'el_fire_3',
    reqJutsu: 'el_fire_1',
    category: 'debuff',
    roles: ['controllo'],
    statusId: 'blinded',
    saveStat: 'cos',
    duration: 3,
    reqElement: 'Fuoco',
    minLvl: 4,
    costRyo: 380,
    paCost: 2,
    chakra: 14,
    type: 'nin',
    range: 'Medio (14m)',
    targets: 'Multi-bersaglio (Area)',
    name: 'Nuvola di Cenere Ardente',
    formulaText: '2 PA · 14 PC · Glifo Cenere (-2 Portata, -10% Res. Fisica, blocca LoS, 3t)',
    desc: "Satura l'aria di cenere rovente creando una nube persistente che blocca la Linea di Vista.",
    glyphSpec: {
      kind: 'ash',
      name: 'Nube di Cenere',
      duration: 3,
      auraStatusId: 'in_ash',
      blocksLoS: true,
      rangePenalty: 2,
      physDefDeltaPct: -10,
      color: 'rgba(120, 113, 108, 0.42)',
      borderColor: 'rgba(251, 146, 60, 0.85)',
      effectSummary: '-2 Portata · -10% Res. Fisica · Blocca LoS',
    },
  },
  { id: 'el_fire_4', reqJutsu: 'el_fire_2', cd: 3, category: 'damage', statusChance: 'burned', saveStat: 'cos', duration: 2, reqElement: 'Fuoco', minLvl: 7, costRyo: 720, paCost: 3, chakra: 22, baseDmg: 15, scaleStat: 'nin', type: 'nin', range: 'Lungo (22m)', targets: 'Singolo', name: 'Drago di Fuoco Supremo', formulaText: '3 PA · 22 PC · Base 15 · Katon + Ustionato', desc: 'Proietta un colossale drago fiammeggiante che incenerisce e ustiona il bersaglio.' },
  { id: 'el_fire_5', reqJutsu: 'el_fire_4', cd: 4, category: 'damage', statusChance: 'burned', saveStat: 'cos', duration: 2, reqElement: 'Fuoco', minLvl: 10, costRyo: 1200, paCost: 4, chakra: 30, baseDmg: 20, scaleStat: 'nin', type: 'nin', range: 'Lungo (24m)', targets: 'Multi-bersaglio (Area)', name: 'Annientamento di Fuoco', formulaText: '4 PA · 30 PC · Base 20 · Katon · Cono 1→3→5', desc: "Genera un muro di fiamme titanico che avvolge e ustiona l'intero campo di battaglia." },

  // ACQUA (SUITON)
  { id: 'el_water_1', category: 'damage', reqElement: 'Acqua', minLvl: 1, costRyo: 100, paCost: 2, chakra: 10, baseDmg: 9, scaleStat: 'nin', type: 'nin', range: 'Medio (12m)', targets: 'Singolo', name: 'Proiettile Acquatico', formulaText: '2 PA · 10 PC · Base 9 · Suiton', desc: "Spara dalla bocca un getto d'acqua compressa ad altissima pressione." },
  {
    id: 'el_water_mist',
    reqJutsu: 'el_water_1',
    category: 'debuff',
    roles: ['controllo'],
    statusId: 'in_mist',
    saveStat: 'cos',
    duration: 3,
    reqElement: 'Acqua',
    minLvl: 2,
    costRyo: 150,
    paCost: 2,
    chakra: 12,
    type: 'nin',
    range: 'Lungo (24m)',
    targets: 'Multi-bersaglio (Area)',
    name: 'Velo di Nebbia',
    formulaText: '2 PA · 12 PC · Glifo Nebbia (Rombo 3 · -2 Portata nemici, +15% Suiton, 3t)',
    desc: "Avvolge un'ampia zona in una nebbia densissima che blocca la Linea di Vista e potenzia Suiton.",
    glyphSpec: {
      kind: 'mist',
      name: 'Velo di Nebbia',
      duration: 3,
      auraStatusId: 'in_mist',
      blocksLoS: true,
      rangePenalty: 2,
      elementBonus: { element: 'Acqua', pct: 15 },
      color: 'rgba(56, 189, 248, 0.25)',
      borderColor: 'rgba(125, 211, 252, 0.85)',
      effectSummary: '-2 Portata nemici · +15% Suiton · Blocca LoS',
    },
  },
  { id: 'el_water_wall', reqJutsu: 'el_water_1', category: 'reaction', duration: 1, cd: 3, bonusStat: 'defAll', bonusVal: 2, reqElement: 'Acqua', minLvl: 3, costRyo: 250, paCost: 2, chakra: 12, type: 'nin', range: 'Personale (0m)', targets: 'Sé stesso', name: 'Muro Acquatico', formulaText: 'Reazione (2 PA prestito · 12 PC): +8% Res. Fisica e +6% Res. Elem.', desc: "Innalza un vortice d'acqua difensivo nel turno nemico prendendo 2 PA dal prossimo turno." },
  { id: 'el_water_prison', reqJutsu: 'el_water_mist', category: 'debuff', roles: ['offensiva', 'controllo'], statusId: 'immobilized', extraStatusId: 'exposed', selfStatusId: 'immobilized', saveStat: 'cos', maintenance: true, upkeepChakra: 6, dotDmg: 5, duration: 3, cd: 3, reqElement: 'Acqua', minLvl: 4, costRyo: 380, paCost: 2, chakra: 16, type: 'nin', range: 'Contatto (2m)', targets: 'Singolo', name: 'Prigione Acquatica', formulaText: '2 PA · 16 PC · Mantenimento · Immobile + Vulnerabile + 5/t', desc: "Rinchiude il nemico in una sfera d'acqua compressa, rendendolo Immobile e Vulnerabile." },
  { id: 'el_water_2', reqJutsu: 'el_water_wall', cd: 3, category: 'damage', roles: ['offensiva', 'controllo'], statusChance: 'slowed', pmLoss: 2, saveStat: 'cos', duration: 2, reqElement: 'Acqua', minLvl: 7, costRyo: 700, paCost: 3, chakra: 22, baseDmg: 15, scaleStat: 'nin', type: 'nin', range: 'Lungo (20m)', targets: 'Singolo', name: 'Drago Acquatico', formulaText: '3 PA · 22 PC · Base 15 · Suiton · Rallentato (-2 PM)', desc: "Evoca un immenso drago d'acqua che travolge e rallenta il bersaglio." },
  { id: 'el_water_3', reqJutsu: 'el_water_2', cd: 4, category: 'damage', roles: ['offensiva', 'controllo'], statusChance: 'slowed', pushCells: 2, saveStat: 'cos', duration: 2, reqElement: 'Acqua', minLvl: 10, costRyo: 1150, paCost: 4, chakra: 28, baseDmg: 19, scaleStat: 'nin', type: 'nin', range: 'Lungo (24m)', targets: 'Multi-bersaglio (Area)', name: 'Grande Onda Esplosiva', formulaText: '4 PA · 28 PC · Base 19 · Suiton · Cono 1→3→5 · Spinta 2c', desc: "Scatena uno tsunami artificiale che spinge indietro e rallenta i nemici nell'area." },

  // VENTO (FUTON)
  { id: 'el_wind_1', category: 'damage', pushCells: 1, reqElement: 'Vento', minLvl: 1, costRyo: 100, paCost: 2, chakra: 10, baseDmg: 9, scaleStat: 'nin', type: 'nin', range: 'Medio (14m)', targets: 'Singolo', name: 'Folata di Vento', formulaText: '2 PA · 10 PC · Base 9 · Futon · Spinta 1c', desc: "Scaglia una lama d'aria compressa che respinge il bersaglio di 1 casella." },
  { id: 'el_wind_buff', reqJutsu: 'el_wind_1', category: 'buff', concentration: true, duration: 3, bonusStat: 'speedAndHit', bonusVal: 2, reqElement: 'Vento', minLvl: 3, costRyo: 250, paCost: 2, chakra: 12, type: 'nin', range: 'Personale (0m)', targets: 'Sé stesso', name: 'Velo del Vento', formulaText: '2 PA · 12 PC · +1 PM e +6% Critico (3t)', desc: "Avvolge il corpo in correnti d'aria che moltiplicano mobilità e colpi critici." },
  { id: 'el_wind_2', reqJutsu: 'el_wind_1', category: 'damage', statusChance: 'exposed', pushCells: 2, saveStat: 'cos', duration: 2, reqElement: 'Vento', minLvl: 5, costRyo: 450, paCost: 3, chakra: 16, baseDmg: 13, scaleStat: 'nin', type: 'nin', range: 'Lungo (20m)', targets: 'Singolo', name: 'Lama del Vento', formulaText: '3 PA · 16 PC · Base 13 · Futon · Spinta 2c e Vulnerabile', desc: "Fendente d'aria invisibile che spinge il nemico e apre la guardia." },
  { id: 'el_wind_vortex', reqJutsu: 'el_wind_2', cd: 3, category: 'damage', pullCells: 1, reqElement: 'Vento', minLvl: 7, costRyo: 720, paCost: 3, chakra: 22, baseDmg: 15, scaleStat: 'nin', type: 'nin', range: 'Medio (16m)', targets: 'Multi-bersaglio (Area)', name: 'Vortice Tagliente', formulaText: '3 PA · 22 PC · Base 15 · Futon · Rombo 1 · Attrazione 1c', desc: "Genera un ciclone affilato che attira e colpisce tutti gli avversari nell'area." },
  { id: 'el_wind_3', reqJutsu: 'el_wind_vortex', cd: 4, category: 'damage', statusChance: 'exposed', saveStat: 'cos', duration: 2, reqElement: 'Vento', minLvl: 10, costRyo: 1200, paCost: 4, chakra: 30, baseDmg: 20, scaleStat: 'nin', type: 'nin', range: 'Lungo (24m)', targets: 'Multi-bersaglio (Area)', name: 'Rasenshuriken', formulaText: '4 PA · 30 PC · Base 20 · Futon · Rombo 2 · Vulnerabile', desc: 'Fonde il Vento in una sfera rotante che esplode in milioni di lame microscopiche.' },

  // TERRA (DOTON)
  { id: 'el_earth_wall', category: 'reaction', duration: 1, cd: 3, bonusStat: 'defAll', bonusVal: 2, reqElement: 'Terra', minLvl: 1, costRyo: 100, paCost: 2, chakra: 10, type: 'nin', range: 'Personale (0m)', targets: 'Sé stesso', name: 'Muro di Roccia', formulaText: 'Reazione (2 PA prestito · 10 PC): +8% Res. Fisica e +6% Res. Elem.', desc: 'Innalza una parete di pietra nel turno nemico prendendo 2 PA dal prossimo turno.' },
  { id: 'el_earth_1', reqJutsu: 'el_earth_wall', category: 'damage', statusChance: 'exposed', pullCells: 1, saveStat: 'cos', duration: 2, reqElement: 'Terra', minLvl: 3, costRyo: 250, paCost: 2, chakra: 12, baseDmg: 10, scaleStat: 'nin', type: 'nin', range: 'Medio (12m)', targets: 'Singolo', name: 'Decapitazione del Sottosuolo', formulaText: '2 PA · 12 PC · Base 10 · Doton · Attrazione 1c e Vulnerabile', desc: 'Afferra il bersaglio da sottoterra attirandolo e rendendolo Vulnerabile.' },
  {
    id: 'el_earth_2',
    reqJutsu: 'el_earth_wall',
    category: 'debuff',
    roles: ['controllo'],
    statusId: 'slowed',
    saveStat: 'cos',
    duration: 3,
    reqElement: 'Terra',
    minLvl: 4,
    costRyo: 380,
    paCost: 2,
    chakra: 14,
    type: 'nin',
    range: 'Medio (14m)',
    targets: 'Multi-bersaglio (Area)',
    name: 'Palude degli Inferi',
    formulaText: '2 PA · 14 PC · Glifo Palude (-2 PM, -10% Res. Doton, 3t)',
    desc: 'Trasforma il terreno in fango profondo persistente che impantana chi resta nella zona.',
    glyphSpec: {
      kind: 'swamp',
      name: 'Palude degli Inferi',
      duration: 3,
      auraStatusId: 'in_swamp',
      pmPenalty: 2,
      resistDeltaPct: { Terra: -10 },
      color: 'rgba(161, 98, 7, 0.34)',
      borderColor: 'rgba(202, 138, 4, 0.85)',
      effectSummary: '-2 PM · -10% Res. Doton',
    },
  },
  { id: 'el_earth_3', reqJutsu: 'el_earth_1', cd: 3, category: 'damage', reqElement: 'Terra', minLvl: 7, costRyo: 700, paCost: 3, chakra: 22, baseDmg: 15, scaleStat: 'nin', type: 'nin', range: 'Medio (14m)', targets: 'Singolo', name: 'Golem di Roccia', formulaText: '3 PA · 22 PC · Base 15 · Doton', desc: 'Plasma un colosso di pietra animata che sferra un pugno devastante.' },
  { id: 'el_earth_4', reqJutsu: 'el_earth_3', cd: 4, category: 'damage', statusChance: 'immobilized', saveStat: 'cos', duration: 2, reqElement: 'Terra', minLvl: 10, costRyo: 1150, paCost: 4, chakra: 28, baseDmg: 19, scaleStat: 'nin', type: 'nin', range: 'Lungo (22m)', targets: 'Multi-bersaglio (Area)', name: 'Prigione dei Pilastri Montani', formulaText: '4 PA · 28 PC · Base 19 · Doton · Muro 5 · Immobile', desc: "Schiaccia l'intera area tra due gigantesche pareti rocciose." },

  // FULMINE (RAITON)
  { id: 'el_light_1', category: 'damage', statusChance: 'paralyzed', apLoss: 1, saveStat: 'cos', duration: 1, reqElement: 'Fulmine', minLvl: 1, costRyo: 100, paCost: 2, chakra: 10, baseDmg: 9, scaleStat: 'nin', type: 'nin', range: 'Contatto (2m)', targets: 'Singolo', name: 'Scarica Statico-Paralitica', formulaText: '2 PA · 10 PC · Base 9 · Raiton · Paralizzato (-1 PA)', desc: 'Scossa elettrica ravvicinata che paralizza i nervi sottraendo 1 PA.' },
  { id: 'el_light_2', reqJutsu: 'el_light_1', category: 'damage', reqElement: 'Fulmine', minLvl: 4, costRyo: 380, paCost: 3, chakra: 16, baseDmg: 13, scaleStat: 'nin', type: 'nin', range: 'Medio (12m)', targets: 'Singolo', name: 'Mille Falchi (Chidori)', formulaText: '3 PA · 16 PC · Base 13 · Raiton · Linea 3', desc: 'Concentra fulmini nella mano scattando in un affondo perforante.' },
  { id: 'el_light_3', reqJutsu: 'el_light_1', cd: 3, category: 'damage', statusChance: 'paralyzed', pmLoss: 1, saveStat: 'cos', duration: 2, reqElement: 'Fulmine', minLvl: 5, costRyo: 460, paCost: 3, chakra: 18, baseDmg: 13, scaleStat: 'nin', type: 'nin', range: 'Ravvicinato (6m)', targets: 'Multi-bersaglio (Area)', name: 'Flusso dei Mille Falchi', formulaText: '3 PA · 18 PC · Base 13 · Raiton · Anello 1–2 · -1 PM', desc: 'Rilascia scariche elettriche a 360 gradi intorno al corpo.' },
  { id: 'el_light_4', reqJutsu: 'el_light_2', cd: 3, category: 'damage', reqElement: 'Fulmine', minLvl: 7, costRyo: 740, paCost: 3, chakra: 22, baseDmg: 16, scaleStat: 'nin', type: 'nin', range: 'Lungo (20m)', targets: 'Singolo', name: 'Pantera Nera', formulaText: '3 PA · 22 PC · Base 16 · Raiton', desc: 'Genera un fulmine nero a forma di pantera che balza sul bersaglio.' },
  { id: 'el_light_5', reqJutsu: 'el_light_4', cd: 5, category: 'damage', statusChance: 'paralyzed', apLoss: 2, saveStat: 'cos', duration: 2, reqElement: 'Fulmine', minLvl: 10, costRyo: 1250, paCost: 4, chakra: 32, baseDmg: 21, scaleStat: 'nin', type: 'nin', range: 'Lungo (24m)', targets: 'Multi-bersaglio (Area)', name: 'Kirin (Saetta Celeste)', formulaText: '4 PA · 32 PC · Base 21 · Raiton · Croce 2 · -2 PA', desc: "Guida un fulmine naturale dalle nubi temporalesche abbattendolo sull'arena." },
];

export function getAvailableJutsusForPlayer(p: Pick<Player, 'element' | 'clanId'>): JutsuDef[] {
  const elStr = p.element || '';
  const clan = p.clanId || 'none';
  const elem = ELEMENT_JUTSUS.filter((j) => j.reqElement && elStr.includes(j.reqElement));
  const clanSkills = CLAN_SKILL_TREES.filter((j) => j.reqClan === clan);
  return [...BASIC_JUTSUS, ...elem, ...clanSkills].sort((a, b) => (a.minLvl || 1) - (b.minLvl || 1));
}

export function getJutsuCooldown(j: JutsuDef): number {
  if (j.cd !== undefined) return j.cd;
  if (j.cooldown !== undefined) return j.cooldown;
  if (j.category === 'reaction') return 3;
  if (j.minLvl >= 6) return 3;
  if (j.minLvl >= 3 || j.category === 'debuff') return 2;
  if (j.category === 'buff') return 1;
  return 0;
}

export function getJutsuStatReq(j: JutsuDef): { stat: StatKey; val: number } | null {
  if (j.reqStat && j.reqStatVal) return { stat: j.reqStat, val: j.reqStatVal };
  const lvl = j.minLvl || 1;
  if (lvl <= 2) return null;
  let val = 7;
  if (lvl >= 11) val = 13;
  else if (lvl >= 8) val = 11;
  else if (lvl >= 5) val = 9;

  let stat: StatKey = 'nin';
  if (j.id.startsWith('iryo_')) stat = 'nin';
  else if (j.id === 'nin_shuriken_bunshin') stat = 'mnd';
  else if (j.type === 'tai' || j.type === 'agi' || j.type === 'nin' || j.type === 'gen') {
    stat = j.type;
  }
  return { stat, val };
}

/**
 * Restituisce le statistiche calibrate della tecnica:
 * - Per tecniche offensive: `finalDmg` è il DANNO BASE calibrato (dopo Maestria), pronto per `computeFinalDamage`.
 * - Per i Genjutsu (`type === 'gen'`): `finalDmg` è SEMPRE 0 (zero danni diretti all'impatto).
 */
export function getJutsuStats(
  j: JutsuDef,
  effStats: Stats,
  jutsuLevels?: Record<string, number>
): ComputedJutsuStats {
  const mastery = (jutsuLevels && jutsuLevels[j.id]) || 1;
  const baseCd = getJutsuCooldown(j);
  const selfOrMelee = isSelfOrMeleeRange(j.range);
  const isGenjutsu = j.type === 'gen';
  const isDamage = j.category === 'damage' && !isGenjutsu;
  const isHeal = j.category === 'heal';

  const finalPa = getJutsuPaCost(j);
  const finalPm = getJutsuPmCost(j);

  const chakraDiscount = mastery >= 4 ? (selfOrMelee ? 6 : 4) : mastery >= 2 ? 2 : 0;
  const minPc = j.type === 'tai' && j.chakra <= 5 ? 0 : 4;
  const finalChakra = Math.max(minPc, j.chakra - chakraDiscount);

  let baseAvgDmg = 0;
  if (isDamage) {
    if (j.baseDmg !== undefined) {
      baseAvgDmg = j.baseDmg;
    } else if (typeof j.calc === 'function') {
      baseAvgDmg = Math.max(5, Math.round(finalPa * 2.7 + (j.chakra / 10) * 3));
    } else {
      baseAvgDmg = Math.max(5, Math.round(finalPa * 2.7 + (j.chakra / 10) * 3));
    }
  } else if (isHeal) {
    const statKey = j.healStat || 'nin';
    baseAvgDmg = Math.max(4, Math.round((j.baseHeal ?? finalPa * 2) + (effStats[statKey] || 0) * (j.healMult ?? 0.35)));
  }

  let dmgMult = 1.0;
  if (isDamage || isHeal) {
    if (mastery >= 5) dmgMult = baseCd === 0 ? 1.5 : 1.4;
    else if (mastery >= 3) dmgMult = 1.2;
  }

  const avgDmg = Math.round(baseAvgDmg * dmgMult);
  const minDmg = avgDmg > 0 ? Math.max(1, Math.round(avgDmg * 0.9)) : 0;
  const maxDmg = avgDmg > 0 ? Math.max(minDmg, Math.round(avgDmg * 1.1)) : 0;

  const reducesCdAt5 = isDamage || isHeal;
  const finalCd = mastery >= 5 && reducesCdAt5 && baseCd > 0 ? Math.max(0, baseCd - 1) : baseCd;

  const hasDuration = !isDamage && !isHeal && !j.utility;
  const baseDuration = j.category === 'reaction' ? (j.duration || 1) : (j.duration || 2);
  const finalDuration = hasDuration ? baseDuration + (mastery >= 3 ? 1 : 0) : (j.duration || 2);

  let finalRange = j.range || 'Medio (12m)';
  if (mastery >= 4 && !selfOrMelee && finalRange.includes('m)')) {
    finalRange = finalRange.replace(/\((\d+)m\)/, (_, m) => `(${parseInt(m, 10) + 4}m)`);
  }

  const isInnate = Boolean(j.reqClan);
  const baseEffectPotency = isInnate ? 3 : 2;
  const finalPotency = baseEffectPotency + (mastery >= 5 ? 1 : 0);
  const finalBonusVal = (j.bonusVal ?? baseEffectPotency) + (mastery >= 5 ? 1 : 0);
  const baseDotDmg = j.dotDmg !== undefined ? j.dotDmg : 0;
  const finalDotDmg = baseDotDmg > 0 ? Math.round(baseDotDmg * (mastery >= 5 ? 1.4 : 1)) : 0;

  return {
    mastery,
    isInnate,
    finalDmg: avgDmg,
    minDmg,
    maxDmg,
    finalChakra,
    finalPa,
    finalPm,
    finalCd,
    baseCd,
    finalDuration,
    finalRange,
    isSelfOrMelee: selfOrMelee,
    finalBonusVal,
    finalPotency,
    finalDotDmg,
  };
}

/** Anteprima del danno effettivo contro 0% Resistenza (senza critico). */
export function previewJutsuImpactDamage(
  j: JutsuDef,
  effStats: Stats,
  affinities: Record<ElementName, number>,
  jutsuLevels?: Record<string, number>
): number {
  if (j.type === 'gen' || j.category !== 'damage') return 0;
  const st = getJutsuStats(j, effStats, jutsuLevels);
  const offKey: StatKey = j.scaleStat || (j.type === 'tai' ? 'tai' : j.id === 'nin_shuriken_bunshin' ? 'mnd' : 'nin');
  const affinity = j.reqElement ? (affinities[j.reqElement] || 0) : 0;
  return computeFinalDamage({
    baseDmg: st.finalDmg,
    offStat: effStats[offKey] || 0,
    affinityPct: affinity,
    resistPct: 0,
    isCrit: false,
  });
}

export function formatJutsuElementBadge(el?: ElementName): string {
  return el ? ELEMENT_OFFICIAL_NAMES[el] : '';
}
