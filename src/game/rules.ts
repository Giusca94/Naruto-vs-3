import { getClanDef } from './clans';
import { ARMOR_CATALOG, CONSUMABLE_CATALOG, WEAPON_CATALOG, getCatalogBase, makeGearInstance } from './items';
import type {
  ActiveEffect,
  DerivedStats,
  ElementAffinityMap,
  ElementName,
  ElementResistMap,
  Enemy,
  LiveCombatStats,
  Player,
  RankName,
  StatKey,
  Stats,
  WeaponDef,
} from './types';

export const ALL_ELEMENTS: ElementName[] = ['Fuoco', 'Acqua', 'Vento', 'Terra', 'Fulmine'];

export const ELEMENT_OFFICIAL_NAMES: Record<ElementName, string> = {
  Fuoco: 'Katon',
  Acqua: 'Suiton',
  Terra: 'Doton',
  Fulmine: 'Raiton',
  Vento: 'Futon',
};

export const ELEMENT_FULL_LABELS: Record<ElementName, string> = {
  Fuoco: 'Katon (Fuoco)',
  Acqua: 'Suiton (Acqua)',
  Terra: 'Doton (Terra)',
  Fulmine: 'Raiton (Fulmine)',
  Vento: 'Futon (Vento)',
};

export const BASE_PA = 6;
export const BASE_PM = 3;
export const MAX_RES_CAP = 50;
export const CRIT_MULTIPLIER = 1.35;
export const MAX_AP_LOSS_PER_TURN = 2;
export const MAX_PM_LOSS_PER_TURN = 2;

export const RANK_PROMOTION_POINTS: Record<RankName, number> = {
  Genin: 0,
  Chunin: 4,
  Jonin: 6,
  Kage: 10,
};

export const RANK_EXTRA_ELEMENT_SLOTS: Record<RankName, number> = {
  Genin: 0,
  Chunin: 1,
  Jonin: 2,
  Kage: 3,
};

export function getPlayerElementsList(elementStr?: string): ElementName[] {
  const raw = elementStr || '';
  return ALL_ELEMENTS.filter((el) => raw.includes(el));
}

export function getAvailableElementUnlocks(p: Pick<Player, 'rank' | 'element' | 'unlockedElements'>): number {
  const earned = RANK_EXTRA_ELEMENT_SLOTS[p.rank || 'Genin'] || 0;
  const used = (p.unlockedElements || []).length;
  const owned = getPlayerElementsList(p.element);
  const remaining = ALL_ELEMENTS.filter((el) => !owned.includes(el)).length;
  return Math.max(0, Math.min(earned - used, remaining));
}

export function appendElementToString(current: string, nextEl: ElementName): string {
  if ((current || '').includes(nextEl)) return current;
  return current ? `${current} · ${nextEl}` : nextEl;
}

/** Progression supported indefinitely beyond level 20 (no hard cap). */
export const MAX_LEVEL = 20;
export const MAX_STAT_CAP = 999;
export const CREATION_STAT_CAP = 16;
export const CELL_METERS = 2;

export const RANK_ORDER: Record<RankName, number> = {
  Genin: 1,
  Chunin: 2,
  Jonin: 3,
  Kage: 4,
};

export const EXP_TABLE = [
  0, 100, 130, 170, 220, 280, 350, 440, 550, 690,
  860, 1080, 1350, 1690, 2110, 2640, 3300, 4120, 5150, 6450, 7900,
];

export function getExpForLevel(level: number): number {
  if (level < EXP_TABLE.length) return EXP_TABLE[level] || 100;
  return Math.round(7900 * Math.pow(1.16, level - 20));
}

/** Official 6 primary characteristics order (internal keys kept for save compatibility). */
export const STAT_KEYS: StatKey[] = ['cos', 'tai', 'mnd', 'nin', 'gen', 'agi'];

export const STAT_LABELS: Record<StatKey, string> = {
  cos: 'Vitalità',
  tai: 'Taijutsu',
  mnd: 'Bukijutsu',
  nin: 'Ninjutsu',
  gen: 'Genjutsu',
  agi: 'Agilità',
};

export const STAT_HINTS: Record<StatKey, string> = {
  cos: '+2 PV Max per punto e peso trasportabile',
  tai: 'Danni mani nude / arti marziali e Blocco (Tackle)',
  mnd: 'Danni attacchi base arma (0 PC) e tecniche con armi',
  nin: 'Danni Elementali (Katon, Suiton, Doton, Raiton, Futon) e +2 PC Max',
  gen: 'Controllo, DoT mentali, Resistenza Mentale e +2 PC Max',
  agi: 'Iniziativa, Probabilità Critico (%) e Fuga',
};

export function getStatMod(val?: number): number {
  return Math.floor(((val ?? 5) - 4) / 2);
}

export function formatMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function getStatUpgradeCost(val: number): number {
  if (val >= 15) return 3;
  if (val >= 10) return 2;
  return 1;
}

/** Scale 100 PV base: +2 PV per point in Vitalità + level scaling. */
export function computeMaxHp(vit: number, lvl: number): number {
  return 100 + vit * 2 + (lvl - 1) * 8;
}

/** Scale 100 PC base: +2 PC per point in Ninjutsu or Genjutsu + level scaling. */
export function computeMaxChakra(nin: number, gen: number, lvl: number): number {
  return 100 + (nin + gen) * 2 + (lvl - 1) * 4;
}

export function getEffectiveStats(p: Player): Stats {
  const base: Stats = { ...(p.stats || { cos: 5, mnd: 5, agi: 5, tai: 5, nin: 5, gen: 5 }) };
  const gearList = [p.equipped?.armorObj, ...(p.equipped?.weaponObjs || [])].filter(Boolean);
  gearList.forEach((g) => {
    if (g?.statBonuses) {
      STAT_KEYS.forEach((k) => {
        const b = g.statBonuses[k];
        if (b) base[k] = (base[k] || 5) + b;
      });
    }
  });
  return base;
}

export function getMaxCarryWeight(p: Player): number {
  const eff = getEffectiveStats(p);
  return 10 + (eff.cos || 5) * 3;
}

export function computeCurrentWeight(p: Player): number {
  let total = 0;
  const hasArmorComp = (p.competences || []).includes('comp_armor');
  if (p.equipped?.armorObj) {
    const a = getCatalogBase(p.equipped.armorObj.catId);
    if (a) total += Math.max(0.5, a.weight - (hasArmorComp ? 1.5 : 0));
  }
  (p.equipped?.weaponObjs || []).forEach((wObj) => {
    const w = getCatalogBase(wObj.catId);
    if (w) total += w.weight;
  });
  (p.gearBag || []).forEach((gObj) => {
    const b = getCatalogBase(gObj.catId);
    if (b) total += b.weight;
  });
  Object.keys(p.backpack || {}).forEach((id) => {
    const qty = p.backpack[id] || 0;
    const item = CONSUMABLE_CATALOG.find((c) => c.id === id);
    if (item && qty > 0) total += item.weight * qty;
  });
  return Math.round(total * 10) / 10;
}

export function isProficientWithWeapon(p: Player, wepBase?: WeaponDef | null): boolean {
  if (!wepBase) return true;
  const comps = p.competences || [];
  if (['wep_tanto', 'wep_katana', 'wep_raijin'].includes(wepBase.id)) return comps.includes('comp_blades');
  if (['wep_kunai', 'wep_fuma'].includes(wepBase.id)) return comps.includes('comp_thrown');
  if (['wep_kubikiribocho', 'wep_samehada'].includes(wepBase.id)) return comps.includes('comp_heavy_blades');
  if (wepBase.id === 'wep_fan') return comps.includes('comp_fans');
  return false;
}

export function canUnlockGear(p: Player, item: { minLvl: number; reqRank: RankName }): boolean {
  return p.level >= item.minLvl && RANK_ORDER[p.rank || 'Genin'] >= RANK_ORDER[item.reqRank || 'Genin'];
}

/** Official rule: 3 PM base + equipment speed bonus (in cells, 1 PM = 1 cell). */
export function getBaseMoveCells(_agi: number, armorSpeedBonusM = 0): number {
  const armorCells = Math.round(armorSpeedBonusM / CELL_METERS);
  return Math.max(2, BASE_PM + armorCells);
}

export function clampPct(val: number, max = MAX_RES_CAP): number {
  return Math.max(0, Math.min(max, Math.round(val)));
}

/**
 * Official rule: Elemental Resistances start at 0%.
 * Only innate/clan/unlocked Chakra Natures (+10% each), equipment, and buffs raise them.
 * Hard cap: 50%.
 */
export function buildElementResists(
  ownedElements: ElementName[],
  armorElemRes = 0,
  clanElemRes?: Partial<Record<ElementName, number>>,
  clanElemResAll = 0
): ElementResistMap {
  const calc = (el: ElementName) => {
    const innate = clanElemRes?.[el] !== undefined ? clanElemRes[el]! : ownedElements.includes(el) ? 10 : 0;
    const unlockedExtra = clanElemRes?.[el] === undefined ? 0 : ownedElements.includes(el) ? 0 : 0;
    return clampPct(innate + unlockedExtra + armorElemRes + clanElemResAll, MAX_RES_CAP);
  };
  return {
    Fuoco: calc('Fuoco'),
    Acqua: calc('Acqua'),
    Terra: calc('Terra'),
    Fulmine: calc('Fulmine'),
    Vento: calc('Vento'),
  };
}

/**
 * Official rule: Elemental Affinities start at 0%.
 * Innate/clan/unlocked Chakra Natures grant +15% on each mastered element (hybrid clans get BOTH).
 */
export function buildElementAffinities(
  ownedElements: ElementName[],
  clanAff?: Partial<Record<ElementName, number>>
): ElementAffinityMap {
  const calc = (el: ElementName) => {
    const base = clanAff?.[el] !== undefined ? clanAff[el]! : ownedElements.includes(el) ? 15 : 0;
    return Math.max(0, Math.round(base));
  };
  return {
    Fuoco: calc('Fuoco'),
    Acqua: calc('Acqua'),
    Terra: calc('Terra'),
    Fulmine: calc('Fulmine'),
    Vento: calc('Vento'),
  };
}

// Keep legacy alias names exported in case any component imports them
export function buildResistsFromStats(
  _s: Stats,
  armorElemRes = 0,
  extra?: Partial<Record<ElementName, number>>,
  ownedElements: ElementName[] = []
): ElementResistMap {
  return buildElementResists(ownedElements, armorElemRes, extra, 0);
}

export function buildAffinitiesFromStats(
  _s: Stats,
  ownedElements: ElementName[],
  clanAff?: Partial<Record<ElementName, number>>
): ElementAffinityMap {
  return buildElementAffinities(ownedElements, clanAff);
}

export function getDerivedStats(p: Player): DerivedStats {
  const eff = getEffectiveStats(p);
  const clan = getClanDef(p.clanId, p.village);
  const armorInst = p.equipped?.armorObj || makeGearInstance('outfit_base');
  const armorBase = ARMOR_CATALOG.find((i) => i.id === armorInst.catId) || ARMOR_CATALOG[0];
  const hasArmorComp = (p.competences || []).includes('comp_armor');
  const armorDefPct = (armorBase.defBonus || 0) * 5 + (hasArmorComp ? 5 : 0);
  const armorElemRes = (armorBase.defBonus || 0) * 3;

  const eqWeapons = (p.equipped?.weaponObjs || [])
    .map((wObj) => {
      const base = WEAPON_CATALOG.find((w) => w.id === wObj.catId);
      return base ? { ...base, uid: wObj.uid, dropped: wObj.dropped, statBonuses: wObj.statBonuses } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const weaponDmgBonus = eqWeapons.reduce((sum, w) => sum + w.dmg, 0);
  const profCritBonus = eqWeapons.reduce((sum, w) => {
    const prof = isProficientWithWeapon(p, w) ? 5 : 0;
    const rareCrit = w.id === 'wep_raijin' && isProficientWithWeapon(p, w) ? 5 : 0;
    return sum + prof + rareCrit;
  }, 0);

  const ownedElements = getPlayerElementsList(p.element);
  const moveCells = getBaseMoveCells(eff.agi, armorBase.speedBonus || 0);
  const physDefPct = clampPct(armorDefPct + (clan.physResBonus || 0), MAX_RES_CAP);
  const resists = buildElementResists(ownedElements, armorElemRes, clan.elementResists, clan.elemResAllBonus || 0);
  const affinities = buildElementAffinities(ownedElements, clan.elementAffinities);
  const physAffinityPct = 0; // Taijutsu/Bukijutsu scale directly via linear stat formula
  const mentalRes = Math.max(0, Math.round(eff.gen * 2 + (clan.mentalResBonus || 0) + (armorBase.defBonus || 0) * 2));
  const tackle = Math.max(0, Math.round(eff.tai * 1.5 + (clan.tackleBonus || 0)));
  const dodge = Math.max(0, Math.round(eff.agi * 1.5 + (clan.dodgeBonus || 0)));
  const critPct = clampPct(Math.round(5 + eff.agi * 1.5 + profCritBonus + (clan.critBonus || 0)), 75);
  const initiative = Math.round(eff.agi * 4 + eff.gen);

  return {
    effStats: eff,
    speed: moveCells * CELL_METERS,
    basePa: BASE_PA,
    moveCells,
    physDefPct,
    mentalRes,
    tackle,
    dodge,
    resists,
    physAffinityPct,
    affinities,
    critPct,
    initiative,
    weaponDmgBonus,
    eqWeapons,
    armorBase,
    armorInst,
  };
}

/**
 * Official linear damage formula (NO soft-cap):
 * DannoFinale = round(DannoBase * (1 + (StatOffensiva + AffinitaElementale) / 100) * (1 - min(50, Resistenza) / 100) * Crit)
 */
export function computeFinalDamage(params: {
  baseDmg: number;
  offStat: number;
  affinityPct: number;
  resistPct: number;
  isCrit: boolean;
  extraMult?: number;
}): number {
  const { baseDmg, offStat, affinityPct, resistPct, isCrit, extraMult = 1 } = params;
  const cappedRes = Math.max(0, Math.min(MAX_RES_CAP, resistPct));
  const val =
    baseDmg *
    (1 + (offStat + affinityPct) / 100) *
    (1 - cappedRes / 100) *
    (isCrit ? CRIT_MULTIPLIER : 1.0) *
    extraMult;
  return Math.max(1, Math.round(val));
}

/** Chance (5%–60%) to resist PA/PM/Range loss based on target Mental Resistance vs caster Genjutsu. */
export function getControlResistChance(targetMentalRes: number, attackerGen: number): number {
  return Math.max(5, Math.min(60, Math.round(targetMentalRes - attackerGen * 0.8)));
}

export const ELEMENT_ADVANTAGE: Record<ElementName, ElementName> = {
  Fuoco: 'Vento',
  Vento: 'Fulmine',
  Fulmine: 'Terra',
  Terra: 'Acqua',
  Acqua: 'Fuoco',
};

export function hasElementAdvantage(atkOrDefEl?: string, targetEl?: string): boolean {
  const a = (atkOrDefEl || '').split(' ')[0] as ElementName;
  const d = (targetEl || '').split(' ')[0] as ElementName;
  return Boolean(a && d && ELEMENT_ADVANTAGE[a] === d);
}

export function getElementMultiplier(atkEl?: string, defEl?: string): number {
  if (hasElementAdvantage(atkEl, defEl)) return 1.15;
  if (hasElementAdvantage(defEl, atkEl)) return 0.9;
  return 1.0;
}

export function getEffectiveRangeMeters(rawRangeStr?: string, isBlinded = false): number {
  if (!rawRangeStr || rawRangeStr.includes('Personale')) return 0;
  const match = rawRangeStr.match(/(\d+)m/);
  const m = match ? parseInt(match[1], 10) : 2;
  return isBlinded && m > 4 ? 4 : m;
}

export function getGridDistanceCells(posA: { x: number; y: number }, posB: { x: number; y: number }): number {
  return Math.abs(posA.x - posB.x) + Math.abs(posA.y - posB.y);
}

export function getGridDistanceMeters(posA: { x: number; y: number }, posB: { x: number; y: number }): number {
  return Math.max(2, getGridDistanceCells(posA, posB) * CELL_METERS);
}

export function getEffectiveResistancePct(
  live: Pick<LiveCombatStats, 'physDefPct' | 'resists'>,
  atkType: 'tai' | 'nin' | 'gen' | 'agi',
  element?: ElementName | string
): number {
  if (element && ALL_ELEMENTS.includes(element as ElementName)) {
    return Math.min(MAX_RES_CAP, live.resists[element as ElementName]);
  }
  if (atkType === 'nin' || atkType === 'gen') {
    const vals = Object.values(live.resists);
    return Math.min(MAX_RES_CAP, Math.round(vals.reduce((a, b) => a + b, 0) / vals.length));
  }
  return Math.min(MAX_RES_CAP, live.physDefPct);
}

export function getEffectiveAffinityPct(
  live: Pick<LiveCombatStats, 'physAffinityPct' | 'affinities'>,
  atkType: 'tai' | 'nin' | 'gen' | 'agi',
  element?: ElementName | string
): number {
  if (element && ALL_ELEMENTS.includes(element as ElementName)) {
    return live.affinities[element as ElementName];
  }
  if (atkType === 'nin') {
    return Math.max(...Object.values(live.affinities));
  }
  return 0;
}

export function getLiveCombatStats(
  side: 'player' | 'enemy',
  effects: ActiveEffect[],
  player: Player,
  opts?: { enemyObj?: Enemy | null; flashStep?: boolean; isDash?: boolean }
): LiveCombatStats {
  const enemyObj = opts?.enemyObj || null;
  const effs = effects.filter(
    (e) => e.target === side && (side === 'player' || (enemyObj && e.targetId === enemyObj.id))
  );
  const isImmobile = effs.some((e) => e.statusId === 'immobilized');
  const isSlowed = effs.some((e) => e.statusId === 'slowed');
  const isParalyzed = effs.some((e) => e.statusId === 'paralyzed');
  const isBlinded = effs.some((e) => e.statusId === 'blinded');
  const isBurned = effs.some((e) => e.statusId === 'burned');
  const isInMist = effs.some((e) => e.statusId === 'in_mist');
  const isInAsh = effs.some((e) => e.statusId === 'in_ash');
  const isInSwamp = effs.some((e) => e.statusId === 'in_swamp');
  const isInDarkness = effs.some((e) => e.statusId === 'in_darkness');
  const isInNirvana = effs.some((e) => e.statusId === 'in_nirvana');

  const unitElements =
    side === 'player' ? getPlayerElementsList(player.element) : enemyObj ? [enemyObj.element] : [];
  const isSuitonUser = unitElements.includes('Acqua');

  let critBonus = 0;
  let speedBonusM = 0;
  let physDefBonus = 0;
  let allResBonus = 0;
  let rangePenalty = 0;
  let apPenalty = 0;
  let pmPenalty = 0;
  const elemResDelta: Partial<Record<ElementName, number>> = {};
  const elemAffDelta: Partial<Record<ElementName, number>> = {};

  effs.forEach((e) => {
    const pot = e.potency || 2;
    if (e.stat === 'hit') critBonus += pot * 4;
    if (e.stat === 'speedAndHit') {
      critBonus += pot * 3;
      speedBonusM += Math.max(2, pot);
    }
    if (e.stat === 'defAll') {
      physDefBonus += pot * 4;
      allResBonus += pot * 3;
    }
    if (e.stat === 'defTai') {
      physDefBonus += pot * 5;
    }
    if (e.stat === 'byakugo') {
      critBonus += pot * 4;
      physDefBonus += pot * 4;
      allResBonus += pot * 3;
    }
    if (e.statusId === 'paralyzed') {
      critBonus -= 10;
      pmPenalty += 1;
    }
    if (e.statusId === 'blinded') {
      rangePenalty += 3;
    }
    if (e.statusId === 'slowed') {
      physDefBonus -= 8;
      pmPenalty += 1;
    }
    if (e.statusId === 'exposed') {
      physDefBonus -= 10;
      allResBonus -= 10;
    }
    if (e.statusId === 'ap_debt') {
      apPenalty += Math.max(1, e.potency || 1);
    }
    if (e.statusId === 'pm_reduced') {
      pmPenalty += Math.max(1, e.potency || 1);
    }
  });

  // Cap control penalties per turn to max 2 PA and max 2 PM
  apPenalty = Math.min(MAX_AP_LOSS_PER_TURN, apPenalty);
  pmPenalty = Math.min(MAX_PM_LOSS_PER_TURN, pmPenalty);

  // Zone auras
  if (isInMist) {
    if (isSuitonUser) {
      elemAffDelta.Acqua = (elemAffDelta.Acqua || 0) + 15;
    } else {
      rangePenalty += 2;
    }
  }
  if (isInAsh) {
    rangePenalty += 2;
    physDefBonus -= 10;
  }
  if (isInSwamp) {
    pmPenalty = Math.min(MAX_PM_LOSS_PER_TURN, pmPenalty + 2);
    elemResDelta.Terra = (elemResDelta.Terra || 0) - 10;
  }
  if (isInDarkness) {
    rangePenalty += 3;
    pmPenalty = Math.min(MAX_PM_LOSS_PER_TURN, pmPenalty + 1);
  }
  if (isInNirvana) {
    apPenalty = Math.min(MAX_AP_LOSS_PER_TURN, apPenalty + 1);
  }

  const applyRes = (base: ElementResistMap): ElementResistMap => ({
    Fuoco: clampPct(base.Fuoco + allResBonus + (elemResDelta.Fuoco || 0), MAX_RES_CAP),
    Acqua: clampPct(base.Acqua + allResBonus + (elemResDelta.Acqua || 0), MAX_RES_CAP),
    Terra: clampPct(base.Terra + allResBonus + (elemResDelta.Terra || 0), MAX_RES_CAP),
    Fulmine: clampPct(base.Fulmine + allResBonus + (elemResDelta.Fulmine || 0), MAX_RES_CAP),
    Vento: clampPct(base.Vento + allResBonus + (elemResDelta.Vento || 0), MAX_RES_CAP),
  });

  const applyAff = (base: ElementAffinityMap): ElementAffinityMap => ({
    Fuoco: Math.max(0, base.Fuoco + (elemAffDelta.Fuoco || 0)),
    Acqua: Math.max(0, base.Acqua + (elemAffDelta.Acqua || 0)),
    Terra: Math.max(0, base.Terra + (elemAffDelta.Terra || 0)),
    Fulmine: Math.max(0, base.Fulmine + (elemAffDelta.Fulmine || 0)),
    Vento: Math.max(0, base.Vento + (elemAffDelta.Vento || 0)),
  });

  if (side === 'player') {
    const der = getDerivedStats(player);
    const eff = der.effStats;
    if (opts?.flashStep) speedBonusM += 6;
    let cells = isImmobile
      ? 0
      : Math.max(0, Math.round((der.speed + speedBonusM) / CELL_METERS) - pmPenalty);
    if (opts?.isDash && !isImmobile) cells = Math.max(cells, der.moveCells + 2 - pmPenalty);
    const speed = isImmobile ? 0 : cells * CELL_METERS;
    return {
      speed,
      moveCells: cells,
      physDefPct: clampPct(der.physDefPct + physDefBonus, MAX_RES_CAP),
      mentalRes: der.mentalRes,
      tackle: der.tackle,
      dodge: der.dodge,
      resists: applyRes(der.resists),
      physAffinityPct: 0,
      affinities: applyAff(der.affinities),
      critPct: clampPct(der.critPct + critBonus, 85),
      initiative: der.initiative,
      rangePenalty,
      apPenalty,
      pmPenalty,
      isInMist,
      dcNin: 10 + getStatMod(eff.nin),
      dcGen: 10 + getStatMod(eff.gen),
      dcTai: 10 + getStatMod(eff.tai),
      saveCos: getStatMod(eff.cos) - (isBurned ? 1 : 0),
      saveMnd: getStatMod(eff.gen),
      isImmobile,
      isParalyzed,
      isBlinded,
      isSlowed,
      isBurned,
    };
  }

  const en = enemyObj!;
  const baseCells = Math.max(1, Math.round(en.speed / CELL_METERS));
  const cells = isImmobile ? 0 : Math.max(0, baseCells + Math.round(speedBonusM / CELL_METERS) - pmPenalty);
  const speed = isImmobile ? 0 : cells * CELL_METERS;
  const enResists = en.resists || buildElementResists([en.element], (en.armor?.defBonus || 0) * 3);
  const enAffinities = en.affinities || buildElementAffinities([en.element]);
  return {
    speed,
    moveCells: cells,
    physDefPct: clampPct((en.physDefPct ?? (en.armor?.defBonus || 0) * 5) + physDefBonus, MAX_RES_CAP),
    mentalRes: en.mentalRes ?? Math.round(en.gen * 2),
    tackle: en.tackle ?? Math.round(en.tai * 1.5),
    dodge: en.dodge ?? Math.round(en.agi * 1.5),
    resists: applyRes(enResists),
    physAffinityPct: 0,
    affinities: applyAff(enAffinities),
    critPct: clampPct((en.critPct ?? Math.round(5 + en.agi * 1.5)) + critBonus, 85),
    initiative: en.initiative ?? Math.round(en.agi * 4 + en.gen),
    rangePenalty,
    apPenalty,
    pmPenalty,
    isInMist,
    dcNin: 10 + getStatMod(en.nin),
    dcGen: 10 + getStatMod(en.gen),
    dcTai: 10 + getStatMod(en.tai),
    saveCos: getStatMod(en.cos) - (isBurned ? 1 : 0),
    saveMnd: getStatMod(en.gen),
    isImmobile,
    isParalyzed,
    isBlinded,
    isSlowed,
    isBurned,
  };
}

export function normalizePlayer(raw: Partial<Player>): Player {
  const stats: Stats = {
    cos: raw.stats?.cos || 5,
    mnd: raw.stats?.mnd || 5,
    agi: raw.stats?.agi || 5,
    tai: raw.stats?.tai || 5,
    nin: raw.stats?.nin || 5,
    gen: raw.stats?.gen || 5,
  };
  const level = Math.max(1, raw.level || 1);
  const armorObj = raw.equipped?.armorObj?.catId ? raw.equipped.armorObj : makeGearInstance('outfit_base');
  let weaponObjs = Array.isArray(raw.equipped?.weaponObjs) ? raw.equipped.weaponObjs : [];
  const gearBag = Array.isArray(raw.gearBag) ? raw.gearBag : [];
  const gearStorage = Array.isArray(raw.gearStorage) ? raw.gearStorage : [];
  if (weaponObjs.length === 0 && gearBag.length === 0 && gearStorage.length === 0) {
    weaponObjs = [makeGearInstance('wep_kunai')];
  }
  const p: Player = {
    name: raw.name || 'Shinobi',
    village: raw.village || 'Foglia (Konoha)',
    clanId: raw.clanId || 'none',
    clanName: raw.clanName || 'Nessun Clan (Shinobi Comune)',
    element: raw.element || 'Fuoco',
    look: {
      gender: raw.look?.gender || 'male',
      hairStyle: raw.look?.hairStyle || 'hair_1',
      hairColor: raw.look?.hairColor || '#222630',
      outfitStyle: raw.look?.outfitStyle || (raw.look?.gender === 'female' ? 'outfit_kunoichi' : 'outfit_ninja'),
      skinColor: raw.look?.skinColor || '#f6d2b1',
      eyeColor: raw.look?.eyeColor || '#2d2420',
      outfitPrimaryColor: raw.look?.outfitPrimaryColor || '#25344f',
      outfitSecondaryColor: raw.look?.outfitSecondaryColor || '#4a5568',
      headbandColor: raw.look?.headbandColor || '#22304a',
      tunicColor: raw.look?.tunicColor || raw.look?.outfitPrimaryColor || '#25344f',
      pantsColor: raw.look?.pantsColor || raw.look?.outfitSecondaryColor || '#334155',
      beltColor: raw.look?.beltColor || '#1e293b',
      shoesColor: raw.look?.shoesColor || '#272c36',
      bakedSprites: raw.look?.bakedSprites,
    },
    rank: raw.rank || 'Genin',
    level,
    exp: raw.exp || 0,
    nextExp: getExpForLevel(level),
    ryo: raw.ryo ?? 100,
    hp: raw.hp ?? computeMaxHp(stats.cos, level),
    maxHp: computeMaxHp(stats.cos, level),
    chakra: raw.chakra ?? computeMaxChakra(stats.nin, stats.gen, level),
    maxChakra: computeMaxChakra(stats.nin, stats.gen, level),
    freePoints: raw.freePoints ?? 0,
    academyProgress: raw.academyProgress ?? 0,
    stats,
    jutsus: Array.isArray(raw.jutsus) && raw.jutsus.length > 0 ? raw.jutsus : ['bunshin'],
    jutsuLevels: raw.jutsuLevels || { bunshin: 1 },
    competences: Array.isArray(raw.competences) ? raw.competences : [],
    equipped: { armorObj, weaponObjs },
    gearBag,
    gearStorage,
    backpack: raw.backpack || { smoke_bomb: 1, ninja_wire: 1 },
    storage: raw.storage || {},
    unlockedElements: Array.isArray(raw.unlockedElements) ? raw.unlockedElements : [],
  };
  const eff = getEffectiveStats(p);
  p.maxHp = computeMaxHp(eff.cos, p.level);
  p.maxChakra = computeMaxChakra(eff.nin, eff.gen, p.level);
  p.hp = Math.min(Math.max(1, p.hp), p.maxHp);
  p.chakra = Math.min(Math.max(0, p.chakra), p.maxChakra);
  return p;
}

export function getNextExamKey(p: Player): 'EXAM_CHUNIN' | 'EXAM_JONIN' | 'EXAM_KAGE' | null {
  if (p.rank === 'Genin' && p.level >= 5) return 'EXAM_CHUNIN';
  if (p.rank === 'Chunin' && p.level >= 10) return 'EXAM_JONIN';
  if (p.rank === 'Jonin' && p.level >= 15) return 'EXAM_KAGE';
  return null;
}
