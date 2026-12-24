const ARMOR_CATALOG = [
  { id: 'outfit_base', name: 'Tuta Accademia', rarity: 'Comune', minLvl: 1, reqRank: 'Genin', weight: 2, cost: 0, defBonus: 0, speedBonus: 0, effect: 'Nessuno', desc: 'Divisa leggera standard da allievo ninja.' },
  { id: 'outfit_travel', name: 'Veste da Viaggio Shinobi', rarity: 'Comune', minLvl: 1, reqRank: 'Genin', weight: 2.5, cost: 180, defBonus: 1, speedBonus: 2, effect: '+1 Difesa Fisica/Nin, +2m Velocità (1 casella)', desc: 'Abiti comodi con protezioni leggere per le prime missioni.' },
  { id: 'outfit_mesh', name: 'Cotta a Rete Rinforzata', rarity: 'Comune', minLvl: 3, reqRank: 'Genin', weight: 3.5, cost: 380, defBonus: 2, speedBonus: 0, effect: '+2 Difesa Fisica/Nin', desc: 'Maglia metallica flessibile indossata sotto la divisa.' },
  { id: 'outfit_chunin', name: 'Giubbotto Tattico Chunin', rarity: 'Comune', minLvl: 5, reqRank: 'Chunin', weight: 4, cost: 850, defBonus: 2, speedBonus: 2, effect: '+2 Difesa Fisica/Nin, +2m Velocità (1 casella)', desc: 'Gilet ufficiale dei Chunin con tasche per rotoli.' },
  { id: 'outfit_anbu', name: 'Armatura Squadra ANBU', rarity: 'Rara', minLvl: 10, reqRank: 'Jonin', weight: 5, cost: 2400, defBonus: 3, speedBonus: 4, effect: '+3 Difesa Fisica/Nin, +4m Velocità (2 caselle)', desc: 'Corazza leggera delle squadre speciali d’élite.' },
  { id: 'outfit_cloak', name: 'Mantello Nuvole Rosse', rarity: 'Leggendaria', minLvl: 15, reqRank: 'Kage', weight: 3, cost: 5800, defBonus: 4, speedBonus: 4, effect: '+4 Difesa Fisica/Nin, +4m Velocità, -3 Chakra Jutsu', desc: 'Mantello leggendario intriso di chakra oscuro.' }
];

const WEAPON_CATALOG = [
  { id: 'wep_kunai', name: 'Set Kunai Tattici', rarity: 'Comune', useType: 'Versatile', minLvl: 1, reqRank: 'Genin', hands: 1, weight: 1.5, cost: 160, dmg: 7, maxRange: 10, rangeText: 'Versatile (Mischia 2m / Lancio 10m)', effect: 'Usabile sia in corpo a corpo che a distanza', desc: 'Pugnali ninja bilanciati per attacchi ravvicinati e lancio.' },
  { id: 'wep_tanto', name: 'Pugnale Tanto da Combattimento', rarity: 'Comune', useType: 'Mischia', minLvl: 2, reqRank: 'Genin', hands: 1, weight: 2, cost: 260, dmg: 10, maxRange: 2, rangeText: 'Mischia (2m)', effect: 'Arma rapida ravvicinata', desc: 'Lama corta rapida per duelli ravvicinati.' },
  { id: 'wep_fuma', name: 'Shuriken Gigante Fuma', rarity: 'Comune', useType: 'Lancio', minLvl: 3, reqRank: 'Genin', hands: 2, weight: 3.5, cost: 420, dmg: 14, maxRange: 14, rangeText: 'Lancio (14m)', effect: 'Colpisce fino a 14m (-3 al tiro se usato in mischia)', desc: 'Enorme stella ninja pieghevole ad alto impatto.' },
  { id: 'wep_katana', name: 'Spada Corta ANBU', rarity: 'Comune', useType: 'Mischia', minLvl: 5, reqRank: 'Chunin', hands: 1, weight: 3, cost: 780, dmg: 14, maxRange: 2, rangeText: 'Mischia (2m)', effect: 'Lama bilanciata d’élite', desc: 'Lama dritta forgiata per colpi letali.' },
  { id: 'wep_fan', name: 'Ventaglio Gigante da Guerra', rarity: 'Rara', useType: 'Versatile', minLvl: 6, reqRank: 'Chunin', hands: 2, weight: 7, cost: 1450, dmg: 17, maxRange: 12, rangeText: 'Versatile (Mischia 2m / Area 12m)', effect: 'Se competente: colpisce TUTTI i nemici (Area) con raffiche Vento', desc: 'Enorme ventaglio pieghevole a due mani.' },
  { id: 'wep_raijin', name: 'Lama del Dio del Fulmine', rarity: 'Rara', useType: 'Versatile', minLvl: 9, reqRank: 'Jonin', hands: 1, weight: 3.5, cost: 2600, dmg: 18, maxRange: 12, rangeText: 'Versatile (Mischia 3m / Lancio 12m)', effect: 'Se competente: danni Fulmine e +1 Mira', desc: 'Spada conduttrice di chakra Raiton usabile anche da lancio.' },
  { id: 'wep_kubikiribocho', name: 'Mannaia Decapitatrice', rarity: 'Rara', useType: 'Mischia', minLvl: 10, reqRank: 'Jonin', hands: 2, weight: 9, cost: 3100, dmg: 23, maxRange: 3, rangeText: 'Mischia (3m)', effect: 'Se competente: ignora il 20% della Difesa Taijutsu nemica', desc: 'Spadone gigante della Nebbia estremamente pesante.' },
  { id: 'wep_samehada', name: 'Pelle di Squalo (Samehada)', rarity: 'Leggendaria', minLvl: 14, reqRank: 'Kage', hands: 2, weight: 10, cost: 6500, dmg: 28, maxRange: 3, rangeText: 'Mischia (3m)', effect: 'Se competente: assorbe +10 Chakra al giocatore ad ogni colpo a segno', desc: 'Spada senziente leggendaria divora-chakra.' }
];

const CONSUMABLE_CATALOG = [
  { id: 'smoke_bomb', name: 'Bomba Fumogena', weight: 0.5, cost: 55, desc: 'Applica Status Accecato (-3 Mira nemica e fuga sicura dal contatto).' },
  { id: 'paper_bomb', name: 'Carta Bomba', weight: 0.2, cost: 80, desc: 'Esplosivo a tempo (+4 al tiro e danni esplosivi).' },
  { id: 'ninja_wire', name: 'Filo Metallico Ninja', weight: 0.5, cost: 45, desc: 'Applica Status Intrappolato (-3 Difesa e blocco movimento).' },
  { id: 'soldier_pill', name: 'Pillola del Soldato', weight: 0.2, cost: 95, desc: 'Ripristina subito +45 Chakra in piena missione.' },
  { id: 'med_salve', name: 'Unguento Medico', weight: 0.5, cost: 85, desc: 'Cura subito +45 HP in missione.' }
];

const COMPETENCE_CATALOG = [
  { id: 'comp_blades', name: 'Competenza: Lame & Spade', minLvl: 1, costRyo: 150, desc: 'Aggiunge +2 al tiro e sblocca gli effetti speciali di Tanto, Spada ANBU e Lama del Fulmine.' },
  { id: 'comp_thrown', name: 'Competenza: Armi da Lancio', minLvl: 1, costRyo: 130, desc: 'Aggiunge +2 al tiro con Kunai Tattici e Shuriken Gigante Fuma.' },
  { id: 'comp_heavy_blades', name: 'Competenza: Spadoni a Due Mani', minLvl: 5, costRyo: 350, desc: 'Aggiunge +2 al tiro e sblocca gli effetti speciali di Mannaia Decapitatrice e Samehada.' },
  { id: 'comp_fans', name: 'Competenza: Ventagli da Guerra', minLvl: 5, costRyo: 320, desc: 'Aggiunge +2 al tiro e sblocca l’attacco ad area del Ventaglio Gigante.' },
  { id: 'comp_armor', name: 'Competenza: Padronanza Armature', minLvl: 3, costRyo: 220, desc: 'Riduce di 1.5 kg il peso dell’armatura indossata e aggiunge +1 alla Difesa Taijutsu.' }
];

const STATUS_CATALOG = {
  burned: { id: 'burned', icon: '🔥', name: 'Ustionato', desc: 'Le fiamme bruciano continuamente: subisce 8 danni fissi a fine turno (ignora difese).' },
  slowed: { id: 'slowed', icon: '💧', name: 'Fradicio / Rallentato', desc: 'Movimenti appesantiti: Velocità dimezzata e -2 alla Difesa Fisica (Taijutsu).' },
  paralyzed: { id: 'paralyzed', icon: '⚡', name: 'Paralizzato', desc: 'Scarica elettrica ai nervi: -3 al Tiro per Colpire e -2 a tutte le Difese.' },
  exposed: { id: 'exposed', icon: '🌪️', name: 'Sbilanciato / Esposto', desc: 'Guardia spezzata: -3 a tutte le Difese contro gli attacchi.' },
  blinded: { id: 'blinded', icon: '👁️', name: 'Accecato', desc: 'Visuale ostruita: -3 al Tiro per Colpire e consente di sganciarsi dal contatto.' },
  trapped: { id: 'trapped', icon: '⛓️', name: 'Intrappolato / Illuso', desc: 'Corpo o mente bloccati: -3 al Tiro, -3 Difesa e danni extra (+Genjutsu) dalle armi.' }
};

function rollDropStatBonuses(tier) {
  const pool = ['cos', 'mnd', 'agi', 'tai', 'nin', 'gen'];
  const points = tier === 'Leggendaria' ? 5 : 3;
  const bonuses = {};
  for (let i = 0; i < points; i++) {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    bonuses[pick] = (bonuses[pick] || 0) + 1;
  }
  return bonuses;
}

function formatStatBonuses(bonuses) {
  if (!bonuses) return '';
  const labels = { cos: 'Cos', mnd: 'Mnd', agi: 'Agi', tai: 'Tai', nin: 'Nin', gen: 'Gen' };
  const parts = Object.keys(bonuses).filter(k => bonuses[k] > 0).map(k => `+${bonuses[k]} ${labels[k]}`);
  return parts.length > 0 ? parts.join(', ') : '';
}
