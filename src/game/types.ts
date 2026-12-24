export type StatKey = 'cos' | 'mnd' | 'agi' | 'tai' | 'nin' | 'gen';
export type RankName = 'Genin' | 'Chunin' | 'Jonin' | 'Kage';
export type EnemyRole = 'Taijutser' | 'Ninjutser' | 'Genjutser' | 'Ibrido';
export type ElementName = 'Fuoco' | 'Acqua' | 'Vento' | 'Terra' | 'Fulmine';
export type StatusId =
  | 'burned'
  | 'slowed'
  | 'paralyzed'
  | 'blinded'
  | 'immobilized'
  | 'exposed'
  | 'in_mist'
  | 'in_ash'
  | 'in_swamp'
  | 'in_darkness'
  | 'in_nirvana'
  | 'in_lava'
  | 'ap_debt'
  | 'pm_reduced';

export type ElementResistMap = Record<ElementName, number>;
export type ElementAffinityMap = Record<ElementName, number>;

export type GlyphKind = 'mist' | 'ash' | 'swamp' | 'darkness' | 'nirvana' | 'lava' | 'poison';

export interface JutsuGlyphSpec {
  kind: GlyphKind;
  name: string;
  duration: number;
  auraStatusId: StatusId;
  blocksLoS?: boolean;
  rangePenalty?: number;
  apPenalty?: number;
  pmPenalty?: number;
  dotDmg?: number;
  physDefDeltaPct?: number;
  resistDeltaPct?: Partial<Record<ElementName, number>>;
  elementBonus?: { element: ElementName; pct: number };
  color: string;
  borderColor: string;
  effectSummary: string;
}

export interface ActiveGlyph {
  id: string;
  jutsuId: string;
  name: string;
  kind: GlyphKind;
  ownerSide: 'player' | 'enemy';
  ownerId: string;
  ownerElement: string;
  cells: GridPos[];
  rounds: number;
  spec: JutsuGlyphSpec;
}
export type JutsuCategory = 'damage' | 'debuff' | 'buff' | 'heal' | 'reaction' | 'shield' | 'toggle';
export type JutsuRoleTag = 'offensiva' | 'difensiva' | 'controllo' | 'supporto' | 'esplorazione';
export type ActionType = 'normal' | 'reaction' | 'movement' | 'utility';
export type JutsuAreaShape =
  | 'SINGLE'
  | 'LINEA'
  | 'CROCE'
  | 'ROMBO'
  | 'ANELLO'
  | 'CONO_GRADINI'
  | 'LINEA_PERP';

export type VfxStrategy = 'PER-CELLA' | 'MACRO-SPRITE';
export type VfxZLayer = 'GROUND' | 'FRONT' | 'DUAL';

export interface JutsuAreaSpec {
  shape: JutsuAreaShape;
  radiusCells: number; // discrete grid cells (1 cell = 2m)
  minRadiusCells?: number; // used for hollow ANELLO rings
  anchor?: 'origin' | 'target'; // 'origin' projects from caster (LINEA, CONO_GRADINI, self ROMBO/ANELLO)
  excludeOrigin?: boolean;
}

export interface JutsuTacticalSpec {
  pattern: JutsuAreaShape;
  minRangeCells: number;
  maxRangeCells: number;
  requiresLoS: boolean;
  linearCast: boolean;
}

export interface JutsuVfxSpec {
  strategy: VfxStrategy;
  zLayer: VfxZLayer;
  staggerMs: number;
}

export interface Stats {
  cos: number;
  mnd: number;
  agi: number;
  tai: number;
  nin: number;
  gen: number;
}

export interface BakedAvatarSprites {
  idle: [string, string, string, string]; // 0: FL, 1: FR, 2: BL, 3: BR
  run?: [[string, string], [string, string], [string, string], [string, string]]; // [dir][stride0|stride1]
}

export interface PlayerLook {
  gender?: 'male' | 'female';
  hairStyle: string;
  hairColor: string;
  outfitStyle: string;
  skinColor?: string;
  eyeColor?: string;
  outfitPrimaryColor?: string;
  outfitSecondaryColor?: string;
  headbandColor?: string;
  tunicColor?: string;
  pantsColor?: string;
  beltColor?: string;
  shoesColor?: string;
  bakedSprites?: BakedAvatarSprites;
}

export interface GearInstance {
  uid: string;
  catId: string;
  dropped: boolean;
  statBonuses: Partial<Stats>;
}

export interface Player {
  name: string;
  village: string;
  clanId: string;
  clanName: string;
  element: string;
  look: PlayerLook;
  rank: RankName;
  level: number;
  exp: number;
  nextExp: number;
  ryo: number;
  hp: number;
  maxHp: number;
  chakra: number;
  maxChakra: number;
  freePoints: number;
  academyProgress: number;
  stats: Stats;
  jutsus: string[];
  jutsuLevels: Record<string, number>;
  competences: string[];
  equipped: {
    armorObj: GearInstance;
    weaponObjs: GearInstance[];
  };
  gearBag: GearInstance[];
  gearStorage: GearInstance[];
  backpack: Record<string, number>;
  storage: Record<string, number>;
  unlockedElements?: ElementName[];
}

export interface ClanDef {
  id: string;
  name: string;
  lockedElement?: string;
  bonus: Partial<Stats>;
  elementAffinities?: Partial<Record<ElementName, number>>;
  elementResists?: Partial<Record<ElementName, number>>;
  physResBonus?: number;
  elemResAllBonus?: number;
  mentalResBonus?: number;
  critBonus?: number;
  tackleBonus?: number;
  dodgeBonus?: number;
}

export interface ArmorDef {
  id: string;
  name: string;
  rarity: string;
  minLvl: number;
  reqRank: RankName;
  weight: number;
  cost: number;
  defBonus: number;
  speedBonus: number;
  effect: string;
  desc: string;
}

export interface WeaponDef {
  id: string;
  name: string;
  rarity: string;
  useType: string;
  minLvl: number;
  reqRank: RankName;
  hands: number;
  weight: number;
  cost: number;
  dmg: number;
  maxRange: number;
  rangeText: string;
  effect: string;
  desc: string;
}

export interface ConsumableDef {
  id: string;
  name: string;
  weight: number;
  cost: number;
  desc: string;
}

export interface FoodItemDef {
  id: string;
  name: string;
  category: 'vita' | 'chakra' | 'combo';
  cost: number;
  hpRestore: number;
  chakraRestore: number;
  fullRestore?: boolean;
  desc: string;
}

export interface PurchaseHistoryEntry {
  id: string;
  shop: 'academy' | 'armory';
  kind: 'jutsu' | 'jutsu_upgrade' | 'competence' | 'gear' | 'consumable';
  itemId: string;
  label: string;
  costRyo: number;
  gearUid?: string;
  storedIn?: 'bag' | 'storage';
  prevMastery?: number;
}

export interface CompetenceDef {
  id: string;
  name: string;
  minLvl: number;
  costRyo: number;
  desc: string;
}

export interface StatusDef {
  id: StatusId;
  name: string;
  short: string;
  desc: string;
  color: string;
}

export interface JutsuDef {
  id: string;
  name: string;
  type: 'tai' | 'nin' | 'gen' | 'agi';
  category: JutsuCategory;
  roles?: JutsuRoleTag[];
  minLvl: number;
  costRyo: number;
  paCost?: number;
  pmCost?: number;
  chakra: number;
  cooldown?: number;
  cd?: number;
  range: string;
  targets: string;
  area?: JutsuAreaSpec;
  formulaText: string;
  desc: string;
  reqJutsu?: string;
  reqClan?: string;
  reqElement?: ElementName;
  reqStat?: StatKey;
  reqStatVal?: number;
  academyLesson?: number;
  baseDmg?: number;
  scaleStat?: StatKey;
  scaleMult?: number;
  calc?: (s: Stats) => number;
  baseHeal?: number;
  healStat?: StatKey;
  healMult?: number;
  cleanse?: boolean;
  bonusStat?: string;
  bonusVal?: number;
  duration?: number;
  concentration?: boolean;
  maintenance?: boolean;
  upkeepChakra?: number;
  dotDmg?: number;
  statusId?: StatusId;
  statusChance?: StatusId;
  extraStatusId?: StatusId;
  selfStatusId?: StatusId;
  saveStat?: 'cos' | 'mnd' | 'gen';
  pushCells?: number;
  pullCells?: number;
  apLoss?: number;
  pmLoss?: number;
  glyphSpec?: JutsuGlyphSpec;
  utility?: boolean;
  utilityTag?: 'deception' | 'mobility';
  utilityBonus?: number;
}

export interface ComputedJutsuStats {
  mastery: number;
  isInnate: boolean;
  finalDmg: number;
  minDmg: number;
  maxDmg: number;
  finalChakra: number;
  finalPa: number;
  finalPm: number;
  finalCd: number;
  baseCd: number;
  finalDuration: number;
  finalRange: string;
  isSelfOrMelee: boolean;
  finalBonusVal: number;
  finalPotency: number;
  finalDotDmg: number;
}

export interface GridPos {
  x: number;
  y: number;
}

export interface ArenaObstacle {
  x: number;
  y: number;
  type: 'wall' | 'cover';
}

export interface Enemy {
  id: string;
  name: string;
  role: EnemyRole;
  level: number;
  element: ElementName;
  gx: number;
  gy: number;
  spawnPos: GridPos;
  lastPath: GridPos[];
  hp: number;
  maxHp: number;
  chakra: number;
  maxChakra: number;
  cos: number;
  mnd: number;
  tai: number;
  nin: number;
  gen: number;
  agi: number;
  armor: { name: string; defBonus: number; speedBonus: number };
  weapon: WeaponDef | null;
  jutsus: JutsuDef[];
  cooldowns: Record<string, number>;
  kunaiAmmo: number;
  speed: number;
  physDefPct: number;
  resists: ElementResistMap;
  affinities?: ElementAffinityMap;
  mentalRes: number;
  tackle: number;
  dodge: number;
  critPct: number;
  initiative: number;
  atk: number;
  paLeft?: number;
  pmLeft?: number;
  apLossTakenThisTurn?: number;
  pmLossTakenThisTurn?: number;
}

export interface ActiveEffect {
  id: string;
  target: 'player' | 'enemy';
  targetId: string;
  name?: string;
  stat?: string;
  statusId?: StatusId;
  potency: number;
  rounds: number;
  dotDmg?: number;
  maintId?: string | null;
  saveStat?: 'cos' | 'mnd' | 'gen';
  saveDc?: number;
  isReaction?: boolean;
  concentration?: boolean;
  isZoneAura?: boolean;
  sourceGlyphId?: string;
  customDesc?: string;
}

export interface TurnOrderEntry {
  side: 'player' | 'enemy';
  id: string;
  name: string;
  init: number;
  agi: number;
}

export interface PendingReaction {
  enemyIdx: number;
  enemyId: string;
  enemyName: string;
  attackName: string;
  chosenJutsu: JutsuDef | null;
  lines: string[];
}

export interface MissionStage {
  type: 'dialogue' | 'skill_check';
  location: string;
  desc: string;
  npcName?: string;
  npcOpening?: string;
  npcTopics?: {
    ask: string;
    persuade: string;
    threaten: string;
  };
  stat?: StatKey;
  statLabel?: string;
  dc?: number;
  successText?: string;
  failText?: string;
  stealthDamage?: number;
}

export interface MissionEnemySeed {
  name?: string;
  role?: EnemyRole;
  element?: ElementName;
}

export interface MissionData {
  rankKey: string;
  title: string;
  biome: string;
  client: string;
  difficultyStars: number;
  rewardMult?: number;
  rewardRyo: number;
  rewardExp: number;
  scaledLevel: number;
  nextRank?: RankName | null;
  lessonStep?: number;
  freeJutsus?: string[];
  freeComp?: string;
  bonusStatPoint?: number;
  startLocation: string;
  stages: MissionStage[];
  combatLocation: string;
  enemies: Enemy[];
}

export type CombatLogIcon =
  | 'move'
  | 'dash'
  | 'attack'
  | 'jutsu'
  | 'heal'
  | 'buff'
  | 'debuff'
  | 'item'
  | 'reaction'
  | 'dot'
  | 'turn'
  | 'victory'
  | 'defeat'
  | 'dialogue'
  | 'check'
  | 'narrative';

export interface LogSegment {
  text: string;
  bold?: boolean;
  tone?: 'actor' | 'action' | 'dmg' | 'heal' | 'move' | 'status' | 'cp' | 'muted' | 'gold';
}

export interface CombatLogEntry {
  id: string;
  kind: 'narrative' | 'player' | 'enemy' | 'system' | 'victory' | 'defeat' | 'dialogue';
  icon?: CombatLogIcon;
  round?: number;
  title?: string;
  body: string;
  segments?: LogSegment[];
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  tone: 'damage' | 'crit' | 'heal' | 'chakra' | 'miss' | 'status' | 'move';
}

export type SpritePose = 'idle' | 'walk' | 'attack' | 'cast' | 'hurt';

export type VfxKind =
  | 'slash'
  | 'kunai'
  | 'fire'
  | 'fire_ball'
  | 'fire_phoenix'
  | 'fire_ash'
  | 'fire_dragon'
  | 'fire_annihilation'
  | 'water'
  | 'water_bullet'
  | 'water_mist'
  | 'water_wall'
  | 'water_prison'
  | 'water_dragon'
  | 'water_wave'
  | 'wind'
  | 'wind_gust'
  | 'wind_veil'
  | 'wind_blade'
  | 'wind_vortex'
  | 'rasenshuriken'
  | 'ice_needles'
  | 'ice_mirrors'
  | 'earth'
  | 'earth_wall'
  | 'earth_headhunter'
  | 'earth_swamp'
  | 'earth_golem'
  | 'earth_pillars'
  | 'lava_torrent'
  | 'lightning'
  | 'genjutsu'
  | 'gen_kai'
  | 'gen_kokohi'
  | 'gen_jubaku'
  | 'gen_nirvana'
  | 'gen_darkness'
  | 'heal'
  | 'buff'
  | 'smoke'
  | 'wire'
  | 'explosion'
  | 'tai';

export interface CombatVfx {
  id: string;
  kind: VfxKind;
  from: GridPos;
  to: GridPos;
  isArea?: boolean;
  facingFrom?: GridPos;
  durationTurns?: number;
  phase?: 'cast' | 'end';
  cells?: GridPos[];
  delayMs?: number;
  vfxStrategy?: VfxStrategy;
  zLayer?: VfxZLayer;
}

export interface PersistentVfx {
  id: string;
  kind:
    | 'water_mist'
    | 'water_wall'
    | 'water_prison'
    | 'water_wave'
    | 'wind_veil'
    | 'fire_ash'
    | 'earth_wall'
    | 'earth_swamp'
    | 'earth_pillars'
    | 'gen_kokohi'
    | 'gen_jubaku'
    | 'gen_nirvana'
    | 'gen_darkness';
  anchor: GridPos;
  cells?: GridPos[];
  targetSide?: 'player' | 'enemy';
  targetId?: string;
  facingFrom?: GridPos;
  rounds: number;
  maintId?: string | null;
  startedAt: number;
}

export interface TurnBudget {
  paMax: number;
  paLeft: number;
  paDebtCurrent: number;
  paDebtNextTurn: number;
  pmMax: number;
  pmUsed: number;
  bonusMoveCells: number;
  moveUsedM: number;
  bonusMoveM: number;
  usedItem: boolean;
  usedDash: boolean;
  usedReactionThisRound: boolean;
  maintTicked: boolean;
  apLossTakenThisTurn: number;
  pmLossTakenThisTurn: number;
}

export interface PlaybackEvent {
  side: 'player' | 'enemy';
  id: string;
  kind: 'move' | 'attack' | 'cast' | 'hurt' | 'heal';
  path?: GridPos[];
  facingTarget?: GridPos;
  vfx?: CombatVfx[];
  popups?: FloatingText[];
}

export interface CombatState {
  active: boolean;
  phase: 'stage' | 'combat' | 'victory' | 'failed';
  round: number;
  turnOrder: TurnOrderEntry[];
  turnIndex: number;
  turnBudget: TurnBudget;
  pendingReaction: PendingReaction | null;
  stageIndex: number;
  dialogueTurns: number;
  rankKey: string;
  nextRank: RankName | null;
  missionData: MissionData | null;
  playerPos: GridPos;
  playerLastPath: GridPos[];
  obstacles: ArenaObstacle[];
  enemies: Enemy[];
  effects: ActiveEffect[];
  glyphs?: ActiveGlyph[];
  persistentVfx?: PersistentVfx[];
  concentration: { id: string; name: string; rounds: number } | null;
  maintenance: {
    id: string;
    name: string;
    targetId: string;
    upkeepChakra: number;
    dotDmg: number;
    rounds: number;
  } | null;
  thrownKunai: GridPos[];
  playerKunaiAmmo: number;
  cooldowns: Record<string, number>;
  logs: CombatLogEntry[];
  lootSummary: string | null;
}

export interface DerivedStats {
  effStats: Stats;
  speed: number;
  basePa: number;
  moveCells: number;
  physDefPct: number;
  mentalRes: number;
  tackle: number;
  dodge: number;
  resists: ElementResistMap;
  physAffinityPct: number;
  affinities: ElementAffinityMap;
  critPct: number;
  initiative: number;
  weaponDmgBonus: number;
  eqWeapons: Array<WeaponDef & { uid: string; dropped: boolean; statBonuses: Partial<Stats> }>;
  armorBase: ArmorDef;
  armorInst: GearInstance;
}

export interface LiveCombatStats {
  speed: number;
  moveCells: number;
  physDefPct: number;
  mentalRes: number;
  tackle: number;
  dodge: number;
  resists: ElementResistMap;
  physAffinityPct: number;
  affinities: ElementAffinityMap;
  critPct: number;
  initiative: number;
  rangePenalty: number;
  apPenalty: number;
  pmPenalty: number;
  isInMist: boolean;
  dcNin: number;
  dcGen: number;
  dcTai: number;
  saveCos: number;
  saveMnd: number;
  isImmobile: boolean;
  isParalyzed: boolean;
  isBlinded: boolean;
  isSlowed: boolean;
  isBurned: boolean;
}

export type VillageTab = 'map' | 'academy' | 'armory' | 'food' | 'inventory' | 'training' | 'missions' | 'settings';
