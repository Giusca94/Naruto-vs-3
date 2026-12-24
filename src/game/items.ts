import type {
  ArmorDef,
  CompetenceDef,
  ConsumableDef,
  FoodItemDef,
  GearInstance,
  StatKey,
  Stats,
  StatusDef,
  StatusId,
  WeaponDef,
} from './types';

export const ARMOR_CATALOG: ArmorDef[] = [
  { id: 'outfit_base', name: 'Tuta Accademia', rarity: 'Comune', minLvl: 1, reqRank: 'Genin', weight: 2, cost: 0, defBonus: 0, speedBonus: 0, effect: 'Nessuno', desc: 'Divisa leggera standard da allievo ninja.' },
  { id: 'outfit_travel', name: 'Veste da Viaggio Shinobi', rarity: 'Comune', minLvl: 1, reqRank: 'Genin', weight: 2.5, cost: 180, defBonus: 1, speedBonus: 2, effect: '+5% Res. Fisica, +3% Res. Elementali, +1 PM', desc: 'Abiti comodi con protezioni leggere per le prime missioni.' },
  { id: 'outfit_mesh', name: 'Cotta a Rete Rinforzata', rarity: 'Comune', minLvl: 3, reqRank: 'Genin', weight: 3.5, cost: 380, defBonus: 2, speedBonus: 0, effect: '+10% Res. Fisica, +6% Res. Elementali', desc: 'Maglia metallica flessibile indossata sotto la divisa.' },
  { id: 'outfit_chunin', name: 'Giubbotto Tattico Chunin', rarity: 'Comune', minLvl: 5, reqRank: 'Chunin', weight: 4, cost: 850, defBonus: 2, speedBonus: 2, effect: '+10% Res. Fisica, +6% Res. Elementali, +1 PM', desc: 'Gilet ufficiale dei Chunin con tasche per rotoli.' },
  { id: 'outfit_anbu', name: 'Armatura Squadra ANBU', rarity: 'Rara', minLvl: 10, reqRank: 'Jonin', weight: 5, cost: 2400, defBonus: 3, speedBonus: 4, effect: '+15% Res. Fisica, +9% Res. Elementali, +2 PM', desc: "Corazza leggera delle squadre speciali d'élite." },
  { id: 'outfit_cloak', name: 'Mantello Nuvole Rosse', rarity: 'Leggendaria', minLvl: 15, reqRank: 'Kage', weight: 3, cost: 5800, defBonus: 4, speedBonus: 4, effect: '+20% Res. Fisica, +12% Res. Elementali, +2 PM, -3 PC Jutsu', desc: 'Mantello leggendario intriso di chakra oscuro.' },
];

export const WEAPON_CATALOG: WeaponDef[] = [
  { id: 'wep_kunai', name: 'Set Kunai Tattici', rarity: 'Comune', useType: 'Versatile', minLvl: 1, reqRank: 'Genin', hands: 1, weight: 1.5, cost: 160, dmg: 6, maxRange: 10, rangeText: 'Versatile (Mischia 1c / Lancio 5c)', effect: '2 PA · 0 PC · Scala con Bukijutsu (mischia o lancio)', desc: 'Pugnali ninja bilanciati per attacchi ravvicinati e lancio.' },
  { id: 'wep_tanto', name: 'Pugnale Tanto da Combattimento', rarity: 'Comune', useType: 'Mischia', minLvl: 2, reqRank: 'Genin', hands: 1, weight: 2, cost: 260, dmg: 7, maxRange: 2, rangeText: 'Mischia (1c)', effect: '2 PA · 0 PC · Arma rapida ravvicinata', desc: 'Lama corta rapida per duelli ravvicinati.' },
  { id: 'wep_fuma', name: 'Shuriken Gigante Fuma', rarity: 'Comune', useType: 'Lancio', minLvl: 3, reqRank: 'Genin', hands: 2, weight: 3.5, cost: 420, dmg: 9, maxRange: 14, rangeText: 'Lancio (7c)', effect: '2 PA · 0 PC · Portata 7c (-25% danni in mischia)', desc: 'Enorme stella ninja pieghevole ad alto impatto.' },
  { id: 'wep_katana', name: 'Spada Corta ANBU', rarity: 'Comune', useType: 'Mischia', minLvl: 5, reqRank: 'Chunin', hands: 1, weight: 3, cost: 780, dmg: 9, maxRange: 2, rangeText: 'Mischia (1c)', effect: "2 PA · 0 PC · Lama bilanciata d'élite", desc: 'Lama dritta forgiata per colpi letali.' },
  { id: 'wep_fan', name: 'Ventaglio Gigante da Guerra', rarity: 'Rara', useType: 'Versatile', minLvl: 6, reqRank: 'Chunin', hands: 2, weight: 7, cost: 1450, dmg: 10, maxRange: 12, rangeText: 'Versatile (Mischia 1c / Area 6c)', effect: '2 PA · 0 PC · Se competente: raffiche Futon ad area', desc: 'Enorme ventaglio pieghevole a due mani.' },
  { id: 'wep_raijin', name: 'Lama del Dio del Fulmine', rarity: 'Rara', useType: 'Versatile', minLvl: 9, reqRank: 'Jonin', hands: 1, weight: 3.5, cost: 2600, dmg: 11, maxRange: 12, rangeText: 'Versatile (Mischia 1c / Lancio 6c)', effect: '2 PA · 0 PC · Se competente: danni Raiton e +5% Critico', desc: 'Spada conduttrice di chakra Raiton usabile anche da lancio.' },
  { id: 'wep_kubikiribocho', name: 'Mannaia Decapitatrice', rarity: 'Rara', useType: 'Mischia', minLvl: 10, reqRank: 'Jonin', hands: 2, weight: 9, cost: 3100, dmg: 13, maxRange: 3, rangeText: 'Mischia (1c)', effect: '2 PA · 0 PC · Se competente: ignora 20% Res. Fisica nemica', desc: 'Spadone gigante della Nebbia estremamente pesante.' },
  { id: 'wep_samehada', name: 'Pelle di Squalo (Samehada)', rarity: 'Leggendaria', useType: 'Mischia', minLvl: 14, reqRank: 'Kage', hands: 2, weight: 10, cost: 6500, dmg: 15, maxRange: 3, rangeText: 'Mischia (1c)', effect: '2 PA · 0 PC · Se competente: assorbe +4 PV ad ogni colpo a segno', desc: 'Spada senziente leggendaria dalle scaglie voraci.' },
];

export const CONSUMABLE_CATALOG: ConsumableDef[] = [
  { id: 'smoke_bomb', name: 'Bomba Fumogena', weight: 0.5, cost: 55, desc: 'Applica Status Accecato (-3 Portata massima, 2t).' },
  { id: 'paper_bomb', name: 'Carta Bomba', weight: 0.2, cost: 80, desc: 'Esplosivo tattico: infligge 12–18 danni sul bersaglio.' },
  { id: 'ninja_wire', name: 'Filo Metallico Ninja', weight: 0.5, cost: 45, desc: 'Applica Status Immobile (-2 PM, 2t).' },
  { id: 'soldier_pill', name: 'Pillola del Soldato', weight: 0.2, cost: 95, desc: 'Scatto di adrenalina: +1 PA immediato nel turno corrente (non ricarica PC).' },
  { id: 'med_salve', name: 'Unguento Medico', weight: 0.5, cost: 85, desc: 'Cura subito +18 PV in missione.' },
];

export const FOOD_CATALOG: FoodItemDef[] = [
  { id: 'tea_sencha', name: 'Tè Verde Sencha', category: 'chakra', cost: 10, hpRestore: 0, chakraRestore: 40, desc: 'Infuso caldo che rinvigorisce rapidamente il flusso del chakra.' },
  { id: 'onigiri_salmon', name: 'Onigiri al Salmone', category: 'vita', cost: 12, hpRestore: 45, chakraRestore: 0, desc: 'Spuntino tradizionale che recupera energie fisiche.' },
  { id: 'dango_tricolor', name: 'Dango Tricolore', category: 'combo', cost: 20, hpRestore: 55, chakraRestore: 45, desc: 'Spiedino dolce preferito dagli shinobi dopo l’allenamento.' },
  { id: 'ramen_shoyu', name: 'Ramen Shoyu Classico', category: 'vita', cost: 24, hpRestore: 120, chakraRestore: 0, desc: 'Brodo leggero di soia con uovo marinato e maiale brasato.' },
  { id: 'ramen_miso', name: 'Ramen al Miso Energetico', category: 'chakra', cost: 26, hpRestore: 0, chakraRestore: 120, desc: 'Brodo ricco al miso speziato che ricarica le riserve di chakra.' },
  { id: 'ramen_special', name: 'Ramen Ichiraku Special', category: 'combo', cost: 40, hpRestore: 0, chakraRestore: 0, fullRestore: true, desc: 'La ciotola leggendaria della casa: ripristina al 100% Vita e Chakra.' },
];

export const COMPETENCE_CATALOG: CompetenceDef[] = [
  { id: 'comp_blades', name: 'Competenza: Lame & Spade', minLvl: 1, costRyo: 150, desc: 'Aggiunge +5% Critico e sblocca gli effetti speciali di Tanto, Spada ANBU e Lama del Fulmine.' },
  { id: 'comp_thrown', name: 'Competenza: Armi da Lancio', minLvl: 1, costRyo: 130, desc: 'Aggiunge +5% Critico con Kunai Tattici e Shuriken Gigante Fuma.' },
  { id: 'comp_heavy_blades', name: 'Competenza: Spadoni a Due Mani', minLvl: 5, costRyo: 350, desc: 'Aggiunge +5% Critico e sblocca gli effetti speciali di Mannaia Decapitatrice e Samehada.' },
  { id: 'comp_fans', name: 'Competenza: Ventagli da Guerra', minLvl: 5, costRyo: 320, desc: "Aggiunge +5% Critico e sblocca l'attacco ad area del Ventaglio Gigante." },
  { id: 'comp_armor', name: 'Competenza: Padronanza Armature', minLvl: 3, costRyo: 220, desc: "Riduce di 1.5 kg il peso dell'armatura indossata e aggiunge +5% Res. Fisica." },
];

export const STATUS_CATALOG: Record<StatusId, StatusDef> = {
  burned: {
    id: 'burned',
    name: 'Ustionato',
    short: 'UST',
    desc: 'Infligge danni da Fuoco a inizio turno e riduce la resistenza fisica ai colpi successivi. Non è cumulabile.',
    color: '#ef4444',
  },
  slowed: {
    id: 'slowed',
    name: 'Rallentato',
    short: 'RAL',
    desc: '-2 PM (movimento dimezzato) e -8% Res. Fisica.',
    color: '#38bdf8',
  },
  paralyzed: {
    id: 'paralyzed',
    name: 'Paralizzato',
    short: 'PAR',
    desc: '-10% Critico, -1 PM e impedisce di usare Reazioni difensive.',
    color: '#eab308',
  },
  blinded: {
    id: 'blinded',
    name: 'Accecato',
    short: 'ACC',
    desc: '-3 Portata massima a tutte le tecniche e gli attacchi a distanza.',
    color: '#94a3b8',
  },
  immobilized: {
    id: 'immobilized',
    name: 'Immobile',
    short: 'IMM',
    desc: 'Azzera i PM (0 caselle) e impedisce di compiere azioni.',
    color: '#a855f7',
  },
  exposed: {
    id: 'exposed',
    name: 'Vulnerabile',
    short: 'VUL',
    desc: 'Apre la guardia: -12% Res. Fisica e -10% a tutte le Resistenze Elementali.',
    color: '#f97316',
  },
  in_mist: {
    id: 'in_mist',
    name: 'Nella Nebbia',
    short: 'NEB',
    desc: 'Glifo: -2 Portata massima ai nemici (gli utilizzatori Suiton ottengono +15% Affinità Acqua). Blocca la Linea di Vista.',
    color: '#38bdf8',
  },
  in_ash: {
    id: 'in_ash',
    name: 'Nube di Cenere',
    short: 'CEN',
    desc: 'Glifo: -2 Portata massima e -10% Res. Fisica. Blocca la Linea di Vista.',
    color: '#fb923c',
  },
  in_swamp: {
    id: 'in_swamp',
    name: 'Nella Palude',
    short: 'PAL',
    desc: 'Glifo: -2 PM e -10% Resistenza Terra.',
    color: '#a16207',
  },
  in_darkness: {
    id: 'in_darkness',
    name: 'Oscurità Totale',
    short: 'OSC',
    desc: 'Glifo: -3 Portata massima e -1 PM. Blocca la Linea di Vista.',
    color: '#6366f1',
  },
  in_nirvana: {
    id: 'in_nirvana',
    name: 'Sonno del Nirvana',
    short: 'NIR',
    desc: 'Glifo: -1 PA finché resti nell’area.',
    color: '#c084fc',
  },
  in_lava: {
    id: 'in_lava',
    name: 'Suolo Lavico',
    short: 'LAV',
    desc: 'Glifo: subisci danni da Fuoco/Terra all’inizio del turno finché resti sulla lava.',
    color: '#ea580c',
  },
  ap_debt: {
    id: 'ap_debt',
    name: 'PA Ridotti',
    short: '-PA',
    desc: 'Riduce i Punti Azione disponibili nel turno (massimo -2 PA per turno da controllo).',
    color: '#f43f5e',
  },
  pm_reduced: {
    id: 'pm_reduced',
    name: 'PM Ridotti',
    short: '-PM',
    desc: 'Riduce i Punti Movimento disponibili nel turno (massimo -2 PM per turno da controllo).',
    color: '#06b6d4',
  },
};

export interface EffectGlossaryEntry {
  id: string;
  label: string;
  color: string;
  desc: string;
}

export const EFFECT_GLOSSARY: Record<string, EffectGlossaryEntry> = {
  concentrazione: {
    id: 'concentrazione',
    label: 'Concentrazione',
    color: '#0284c7',
    desc: 'Puoi mantenere attiva una sola tecnica di Concentrazione alla volta. Attivarne un’altra sostituisce quella precedente.',
  },
  mantenimento: {
    id: 'mantenimento',
    label: 'Mantenimento',
    color: '#5b21b6',
    desc: 'Richiede di pagare il costo in PC indicato all’inizio di ogni tuo turno per tenere attiva la presa.',
  },
  pa: {
    id: 'pa',
    label: 'Punti Azione (PA)',
    color: '#0284c7',
    desc: '6 PA base ricaricati al 100% ogni turno. Le tecniche e gli attacchi consumano PA liberamente fino a esaurimento.',
  },
  reazione: {
    id: 'reazione',
    label: 'Reazione (PA in prestito)',
    color: '#0f766e',
    desc: 'Si attiva nel turno avversario e prende in prestito 2 PA dal tuo turno successivo (debito visibile sul contatore PA).',
  },
  movimento: {
    id: 'movimento',
    label: 'Tecnica di Movimento (PM)',
    color: '#059669',
    desc: 'Consuma Punti Movimento (3 PM base) invece di PA per riposizionarsi rapidamente.',
  },
};

export function getCatalogBase(catId: string): ArmorDef | WeaponDef | ConsumableDef | null {
  return (
    ARMOR_CATALOG.find((i) => i.id === catId) ||
    WEAPON_CATALOG.find((i) => i.id === catId) ||
    CONSUMABLE_CATALOG.find((i) => i.id === catId) ||
    null
  );
}

export function makeGearInstance(catId: string, statBonuses?: Partial<Stats> | null): GearInstance {
  const uid = `g_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const isDropped = Boolean(statBonuses && Object.keys(statBonuses).length > 0);
  return { uid, catId, dropped: isDropped, statBonuses: isDropped && statBonuses ? statBonuses : {} };
}

export function rollDropStatBonuses(tier: string): Partial<Stats> {
  const pool: StatKey[] = ['cos', 'mnd', 'agi', 'tai', 'nin', 'gen'];
  const points = tier === 'Leggendaria' ? 5 : 3;
  const bonuses: Partial<Stats> = {};
  for (let i = 0; i < points; i++) {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    bonuses[pick] = (bonuses[pick] || 0) + 1;
  }
  return bonuses;
}

export function formatStatBonuses(bonuses?: Partial<Stats>): string {
  if (!bonuses) return '';
  const labels: Record<StatKey, string> = { cos: 'Vit', mnd: 'Buk', agi: 'Agi', tai: 'Tai', nin: 'Nin', gen: 'Gen' };
  const parts = (Object.keys(bonuses) as StatKey[])
    .filter((k) => (bonuses[k] || 0) > 0)
    .map((k) => `+${bonuses[k]} ${labels[k]}`);
  return parts.join(', ');
}
