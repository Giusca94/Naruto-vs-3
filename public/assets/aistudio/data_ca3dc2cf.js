const CLANS_BY_VILLAGE = {
  "Foglia (Konoha)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "uchiha", name: "Clan Uchiha (Sharingan)", lockedElement: "Fuoco (Katon)", bonus: { gen: 2, nin: 2, mnd: 1 } },
    { id: "hyuga", name: "Clan Hyuga (Byakugan)", bonus: { tai: 3, agi: 2 } },
    { id: "uzumaki", name: "Clan Uzumaki (Forza Vitale)", bonus: { cos: 3, mnd: 3 } },
    { id: "senju", name: "Clan Senju (Arte del Legno)", lockedElement: "Acqua + Terra (Mokuton)", bonus: { cos: 3, nin: 2 } },
    { id: "nara", name: "Clan Nara (Controllo Ombre)", bonus: { gen: 2, mnd: 3 } },
    { id: "akimichi", name: "Clan Akimichi (Espansione)", bonus: { cos: 3, tai: 2 } },
    { id: "inuzuka", name: "Clan Inuzuka (Compagno Animale)", bonus: { tai: 2, agi: 3 } },
    { id: "aburame", name: "Clan Aburame (Insetti Kikaichu)", bonus: { nin: 2, mnd: 3 } }
  ],
  "Sabbia (Suna)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "sabaku", name: "Clan Sabaku (Sabbia & Magnetismo)", lockedElement: "Vento + Terra (Jiton)", bonus: { nin: 3, mnd: 2 } },
    { id: "marionettista", name: "Stirpe Marionettisti", bonus: { gen: 2, mnd: 2, agi: 1 } }
  ],
  "Nebbia (Kiri)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "yuki", name: "Clan Yuki (Arte del Ghiaccio)", lockedElement: "Acqua + Vento (Hyoton)", bonus: { nin: 3, agi: 2 } },
    { id: "terumi", name: "Stirpe Terumi (Lava & Vapore)", lockedElement: "Fuoco + Terra + Acqua (Yoton/Futton)", bonus: { nin: 3, mnd: 2 } },
    { id: "hozuki", name: "Clan Hozuki (Idrificazione)", lockedElement: "Acqua (Suiton)", bonus: { nin: 2, cos: 2, agi: 1 } },
    { id: "kaguya", name: "Clan Kaguya (Arti Ossee)", bonus: { tai: 3, cos: 2 } }
  ],
  "Nuvola (Kumo)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "yotsuki", name: "Clan Yotsuki (Armatura Fulmine)", lockedElement: "Fulmine (Raiton)", bonus: { tai: 2, agi: 2, cos: 1 } },
    { id: "chinoike", name: "Clan Chinoike (Ketsuryugan)", bonus: { gen: 3, mnd: 2 } }
  ],
  "Roccia (Iwa)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "bakuton", name: "Stirpe Esplosiva (Bakuton)", lockedElement: "Terra + Fulmine (Bakuton)", bonus: { nin: 3, cos: 2 } },
    { id: "kamizuru", name: "Clan Kamizuru (Api)", bonus: { nin: 2, mnd: 3 } }
  ],
  "Pioggia (Ame)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "salamandra", name: "Stirpe della Salamandra (Veleni)", bonus: { cos: 3, nin: 2 } }
  ],
  "Suono (Oto)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "jugo", name: "Clan Jugo (Segno Maledetto)", bonus: { tai: 3, cos: 2 } },
    { id: "fuma_oto", name: "Clan Fuma", bonus: { gen: 2, agi: 3 } }
  ],
  "Cascata (Taki)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "taki_hero", name: "Stirpe dell'Acqua Eroica", bonus: { mnd: 3, nin: 2 } }
  ],
  "Erba (Kusa)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "kusa_heal", name: "Stirpe Rigenerante di Kusa", bonus: { cos: 3, mnd: 2 } }
  ]
};

function applyClanElementLock() {
  const village = document.getElementById('ninja-village')?.value || 'Foglia (Konoha)';
  const clanId = document.getElementById('ninja-clan')?.value || 'none';
  const elSelect = document.getElementById('ninja-element');
  if (!elSelect) return;

  const list = CLANS_BY_VILLAGE[village] || [];
  const clan = list.find(c => c.id === clanId);
  Array.from(elSelect.options).forEach(o => { if (o.dataset.locked === '1') o.remove(); });

  if (clan && clan.lockedElement) {
    const opt = document.createElement('option');
    opt.value = clan.lockedElement;
    opt.innerText = `🔒 ${clan.lockedElement} (Innato del Clan)`;
    opt.dataset.locked = '1';
    elSelect.appendChild(opt);
    elSelect.value = clan.lockedElement;
    elSelect.disabled = true;
  } else {
    elSelect.disabled = false;
    elSelect.selectedIndex = 0;
  }
}

function updateClanOptions() {
  const village = document.getElementById('ninja-village')?.value || 'Foglia (Konoha)';
  const clanSelect = document.getElementById('ninja-clan');
  if (!clanSelect) return;
  const list = CLANS_BY_VILLAGE[village] || [{ id: "none", name: "Nessun Clan", bonus: {} }];
  clanSelect.innerHTML = '';
  list.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.innerText = c.name;
    clanSelect.appendChild(opt);
  });
  clanSelect.onchange = () => {
    applyClanElementLock();
    if (typeof updateCreateStatsDisplay === 'function') updateCreateStatsDisplay();
  };
  applyClanElementLock();
  if (typeof updateCreateStatsDisplay === 'function') updateCreateStatsDisplay();
  if (typeof updateLookPreview === 'function') updateLookPreview();
}

function getAvailableJutsusForPlayer(p) {
  const elStr = (p && p.element) || "";
  const clan = (p && p.clanId) || "none";
  const basic = (typeof BASIC_JUTSUS !== 'undefined') ? BASIC_JUTSUS : [];
  const elem = (typeof ELEMENT_JUTSUS !== 'undefined') ? ELEMENT_JUTSUS.filter(j => elStr.includes(j.reqElement)) : [];
  const clanSkills = (typeof CLAN_SKILL_TREES !== 'undefined') ? CLAN_SKILL_TREES.filter(j => j.reqClan === clan) : [];
  return [...basic, ...elem, ...clanSkills].sort((a, b) => a.minLvl - b.minLvl);
}

function getJutsuCooldown(j) {
  if (j.cooldown !== undefined) return j.cooldown;
  if (j.cd !== undefined) return j.cd;
  if (j.minLvl >= 6) return 3;
  if (j.minLvl >= 3 || j.category === 'shield' || j.category === 'debuff') return 2;
  if (j.category === 'buff') return 1;
  return 0;
}

function getJutsuStats(j, playerObj) {
  const mastery = (playerObj?.jutsuLevels && playerObj.jutsuLevels[j.id]) || 1;
  const effStats = (typeof getEffectiveStats === 'function' && playerObj) ? getEffectiveStats(playerObj) : (playerObj?.stats || { cos: 5, mnd: 5, agi: 5, tai: 5, nin: 5, gen: 5 });
  let avgDmg = 0;
  if (typeof j.calc === 'function') {
    const rawCalc = j.calc(effStats);
    const typeMult = j.type === 'tai' ? 0.85 : 1.0;
    const scaledBase = Math.round(rawCalc * 0.62 * typeMult);
    avgDmg = Math.round(scaledBase * (1 + (mastery - 1) * 0.15));
  } else {
    const statVal = effStats[j.scaleStat] || 5;
    avgDmg = Math.round((j.baseDmg || 0) + (statVal * (j.scaleMult || 1)) + ((mastery - 1) * 6));
  }
  const minDmg = Math.max(4, Math.round(avgDmg * 0.85));
  const maxDmg = Math.max(minDmg + 2, Math.round(avgDmg * 1.15));
  const finalChakra = Math.max(5, (j.chakra || 10) - (mastery - 1) * 2);
  const baseCd = getJutsuCooldown(j);
  const finalCd = mastery >= 5 ? Math.max(0, baseCd - 1) : baseCd;
  return { mastery, finalDmg: avgDmg, minDmg, maxDmg, finalChakra, finalCd };
}

const CLAN_SKILL_TREES = [
  { id: "clan_sharingan", reqClan: "uchiha", minLvl: 1, costRyo: 120, chakra: 10, upkeepChakra: 6, cooldown: 0, category: "toggle", bonusStat: "dojutsu", bonusVal: 3, type: "gen", range: "Personale", targets: "Se stesso (Attivo finché hai Chakra)", name: "Sharingan (Attivazione Oculare)", formulaText: "Azione Bonus: +3 Tiro e +3 Difese (Consuma 6 Chakra/turno)", desc: "Abilità oculare del Clan Uchiha: si accende come Azione Bonus e resta attivo finché non lo spegni (consumando 6 Chakra a fine turno). Legge in anticipo i movimenti nemici donando +3 al Tiro per Colpire e +3 a tutte le Difese." },
  { id: "uc_2", reqClan: "uchiha", reqJutsu: "clan_sharingan", minLvl: 4, costRyo: 260, chakra: 28, category: "debuff", statusId: "trapped", duration: 2, type: "gen", range: "Medio (14m)", targets: "Singolo", name: "Sharingan (3 Tomoe): Illusione Demoniaca", formulaText: "Azione: Status Intrappolato (0m movimento, -3 Difese) per 2 round", desc: "Intrappola lo sguardo del nemico in un'illusione paralizzante bloccandolo sul posto." },
  { id: "uc_3", reqClan: "uchiha", reqJutsu: "uc_2", cd: 4, minLvl: 8, costRyo: 520, chakra: 55, category: "damage", type: "nin", range: "Lungo (25m)", targets: "Multi-bersaglio (Area)", name: "Mangekyō: Fiamme Nere (Amaterasu)", formulaText: "48 + (Ninjutsu × 3) + (Genjutsu × 2)", calc: (s) => Math.round(48 + s.nin * 3 + s.gen * 2), statusChance: "burned", desc: "Incendia tutto ciò che entra nel campo visivo con fiamme nere inestinguibili." },
  { id: "uc_4", reqClan: "uchiha", reqJutsu: "uc_3", cd: 5, minLvl: 11, costRyo: 780, chakra: 75, category: "shield", duration: 3, bonusStat: "defAll", bonusVal: 6, type: "nin", range: "Personale", targets: "Se stesso", name: "Susanoo: Armatura Eterea", formulaText: "Azione Bonus: +6 Difesa Totale (3 round)", desc: "Evoca il guerriero spirituale colossale a protezione totale." },

  { id: "clan_byakugan", reqClan: "hyuga", minLvl: 1, costRyo: 120, chakra: 10, upkeepChakra: 6, cooldown: 0, category: "toggle", bonusStat: "dojutsu", bonusVal: 3, type: "tai", range: "Personale", targets: "Se stesso (Attivo finché hai Chakra)", name: "Byakugan (Attivazione Oculare)", formulaText: "Azione Bonus: +3 Tiro e +3 Difese (Consuma 6 Chakra/turno)", desc: "Abilità oculare del Clan Hyūga: si attiva come Azione Bonus e consuma 6 Chakra a fine turno. Offre visione a 360° e percezione dei punti di fuga del chakra, conferendo +3 al Tiro per Colpire e +3 a tutte le Difese." },
  { id: "hy_2", reqClan: "hyuga", reqJutsu: "clan_byakugan", minLvl: 4, costRyo: 260, chakra: 26, category: "damage", type: "tai", range: "Mischia (2m)", targets: "Singolo", name: "Pugno Gentile: 64 Chiusure (Hakke)", formulaText: "26 + (Taijutsu × 2.8) + (Agilità × 1.5)", calc: (s) => Math.round(26 + s.tai * 2.8 + s.agi * 1.5), desc: "Colpisce 64 punti di fuga bloccando il chakra avversario." },
  { id: "hy_3", reqClan: "hyuga", reqJutsu: "hy_2", cooldown: 3, minLvl: 6, costRyo: 420, chakra: 22, category: "reaction", bonusVal: 6, type: "tai", range: "Personale", targets: "Se stesso (Reazione)", name: "Rotazione Suprema (Hakkeshō Kaiten)", formulaText: "Reazione: +6 Difesa contro l'attacco in arrivo", desc: "Reazione difensiva: cupola rotante di chakra che respinge qualsiasi colpo in arrivo." },
  { id: "hy_4", reqClan: "hyuga", reqJutsu: "hy_3", cd: 4, minLvl: 10, costRyo: 680, chakra: 62, category: "damage", type: "tai", range: "Medio (12m)", targets: "Singolo", name: "Palmo d'Aria del Vuoto (Hakke Kūshō)", formulaText: "54 + (Taijutsu × 3.8)", calc: (s) => Math.round(54 + s.tai * 3.8), desc: "Onda d'urto di chakra puro scagliata dal palmo." },

  { id: "se_1", reqClan: "senju", minLvl: 2, costRyo: 160, chakra: 20, category: "debuff", statusId: "trapped", duration: 2, type: "nin", range: "Medio (15m)", targets: "Singolo", name: "Mokuton: Prigione dei Pilastri di Legno", formulaText: "Azione: Status Intrappolato (2 round)", desc: "Genera travi di legno che bloccano l'avversario sul posto." },
  { id: "se_2", reqClan: "senju", reqJutsu: "se_1", minLvl: 5, costRyo: 320, chakra: 36, category: "damage", type: "nin", range: "Lungo (20m)", targets: "Multi-bersaglio (Area)", name: "Mokuton: Nascita della Foresta Rigogliosa", formulaText: "38 + (Ninjutsu × 3.4)", calc: (s) => Math.round(38 + s.nin * 3.4), desc: "Trasforma il terreno in una foresta che stritola i nemici." },
  { id: "yu_1", reqClan: "yuki", minLvl: 2, costRyo: 160, chakra: 20, category: "damage", type: "nin", range: "Medio (15m)", targets: "Multi-bersaglio (Area)", name: "Hyōton: Pioggia di Aghi di Ghiaccio", formulaText: "20 + (Ninjutsu × 2.5)", calc: (s) => Math.round(20 + s.nin * 2.5), desc: "Condensa l'umidità in migliaia di spilli ghiacciati." },
  { id: "yu_2", reqClan: "yuki", reqJutsu: "yu_1", cd: 3, minLvl: 6, costRyo: 380, chakra: 42, category: "damage", type: "nin", range: "Medio (16m)", targets: "Multi-bersaglio (Area)", name: "Hyōton: Specchi Diabolici di Ghiaccio", formulaText: "42 + (Ninjutsu × 3.2) + (Agilità × 2)", calc: (s) => Math.round(42 + s.nin * 3.2 + s.agi * 2), desc: "Cupola di specchi che permette attacchi alla velocità della luce." },

  { id: "na_1", reqClan: "nara", minLvl: 2, costRyo: 150, chakra: 22, category: "debuff", statusId: "trapped", duration: 2, type: "gen", range: "Medio (15m)", targets: "Multi-bersaglio (Area)", name: "Tecnica del Controllo dell'Ombra", formulaText: "Azione: Status Intrappolato (2 round)", desc: "Allunga l'ombra per immobilizzare i nemici." },
  { id: "na_2", reqClan: "nara", reqJutsu: "na_1", cd: 3, minLvl: 5, costRyo: 300, chakra: 36, category: "damage", type: "gen", range: "Medio (15m)", targets: "Singolo", name: "Strangolamento dell'Ombra", formulaText: "34 + (Genjutsu × 3.2)", calc: (s) => Math.round(34 + s.gen * 3.2), desc: "Materializza mani d'ombra che stritolano il bersaglio." },
  { id: "ak_1", reqClan: "akimichi", minLvl: 2, costRyo: 150, chakra: 22, category: "damage", type: "tai", range: "Mischia (3m)", targets: "Multi-bersaglio (Area)", name: "Proiettile Umano Travolgente", formulaText: "22 + (Taijutsu × 2.8)", calc: (s) => Math.round(22 + s.tai * 2.8), desc: "Ingigantisce il corpo travolgendo l'area." },
  { id: "in_1", reqClan: "inuzuka", minLvl: 2, costRyo: 150, chakra: 20, category: "damage", type: "agi", range: "Medio (10m)", targets: "Singolo", name: "Zanne Concatenanti (Gatsūga)", formulaText: "20 + (Taijutsu × 2) + (Agilità × 2.5)", calc: (s) => Math.round(20 + s.tai * 2 + s.agi * 2.5), desc: "Doppio tornado perforante con il compagno animale." },
  { id: "ab_1", reqClan: "aburame", minLvl: 2, costRyo: 160, chakra: 24, category: "debuff", statusId: "blinded", duration: 3, type: "nin", range: "Medio (15m)", targets: "Multi-bersaglio (Area)", name: "Sciame Parassita Kikaichū", formulaText: "Azione: Status Accecato (3 round)", desc: "Nube di insetti che divora il chakra e acceca il bersaglio." },

  { id: "uz_1", reqClan: "uzumaki", minLvl: 3, costRyo: 190, chakra: 34, category: "debuff", statusId: "trapped", duration: 2, type: "nin", range: "Medio (15m)", targets: "Multi-bersaglio (Area)", name: "Catene di Sigillo Adamantino", formulaText: "Azione: Status Intrappolato (2 round)", desc: "Catene dorate di chakra che bloccano qualsiasi nemico." },
  { id: "sa_1", reqClan: "sabaku", minLvl: 2, costRyo: 160, chakra: 18, cooldown: 3, category: "reaction", bonusVal: 5, type: "nin", range: "Personale", targets: "Se stesso (Reazione)", name: "Scudo di Sabbia Automatico", formulaText: "Reazione: +5 Difesa contro l'attacco in arrivo", desc: "Reazione difensiva: la sabbia si solleva da sola per bloccare l'attacco." },
  { id: "sa_2", reqClan: "sabaku", reqJutsu: "sa_1", cd: 3, minLvl: 5, costRyo: 320, chakra: 38, category: "damage", type: "nin", range: "Lungo (20m)", targets: "Multi-bersaglio (Area)", name: "Funerale del Deserto (Sabaku Sōsō)", formulaText: "38 + (Ninjutsu × 3.4)", calc: (s) => Math.round(38 + s.nin * 3.4), desc: "Avvolge e stritola i nemici nella sabbia." },
  { id: "te_1", reqClan: "terumi", minLvl: 3, costRyo: 220, chakra: 30, category: "damage", type: "nin", range: "Medio (16m)", targets: "Multi-bersaglio (Area)", name: "Yōton: Torrente di Lava", formulaText: "32 + (Ninjutsu × 3.2)", calc: (s) => Math.round(32 + s.nin * 3.2), statusChance: "burned", desc: "Sputa lava fusa che scioglie ogni difesa." },
  { id: "ho_1", reqClan: "hozuki", minLvl: 2, costRyo: 160, chakra: 16, cooldown: 3, category: "reaction", bonusVal: 5, type: "nin", range: "Personale", targets: "Se stesso (Reazione)", name: "Tecnica dell'Idrificazione", formulaText: "Reazione: +5 Difesa contro l'attacco in arrivo", desc: "Reazione difensiva: liquefa il corpo lasciando passare i colpi." },
  { id: "ka_1", reqClan: "kaguya", minLvl: 2, costRyo: 160, chakra: 22, category: "damage", type: "tai", range: "Mischia (2m)", targets: "Singolo", name: "Danza della Camelia (Lame d'Osso)", formulaText: "24 + (Taijutsu × 3.2)", calc: (s) => Math.round(24 + s.tai * 3.2), desc: "Fendenti ossei indistruttibili." },
  { id: "yo_1", reqClan: "yotsuki", minLvl: 3, costRyo: 200, chakra: 26, category: "buff", duration: 3, bonusStat: "speedAndHit", bonusVal: 3, type: "tai", range: "Personale", targets: "Se stesso", name: "Armatura di Chakra Fulmineo", formulaText: "Azione Bonus: +3 Velocità e Mira (3 round)", desc: "Stimola il sistema nervoso con scariche elettriche." },
  { id: "ba_1", reqClan: "bakuton", minLvl: 3, costRyo: 220, chakra: 32, category: "damage", type: "nin", range: "Lungo (20m)", targets: "Multi-bersaglio (Area)", name: "Bakuton: Mine d'Argilla Esplosive", formulaText: "34 + (Ninjutsu × 3.3)", calc: (s) => Math.round(34 + s.nin * 3.3), desc: "Esplosioni ad ampio raggio." },
  { id: "ju_1", reqClan: "jugo", minLvl: 3, costRyo: 210, chakra: 30, category: "damage", type: "tai", range: "Medio (12m)", targets: "Multi-bersaglio (Area)", name: "Cannone del Segno Maledetto", formulaText: "30 + (Taijutsu × 3) + Ninjutsu", calc: (s) => Math.round(30 + s.tai * 3 + s.nin), desc: "Scarica di energia naturale pura." },
  { id: "ta_1", reqClan: "taki_hero", minLvl: 3, costRyo: 210, chakra: 32, category: "buff", duration: 3, bonusStat: "speedAndHit", bonusVal: 3, type: "nin", range: "Personale", targets: "Se stesso", name: "Acqua dell'Eroe (Rilascio Chakra)", formulaText: "Azione Bonus: +3 Velocità e Mira (3 round)", desc: "Libera una riserva immensa di chakra puro." },
  { id: "ku_1", reqClan: "kusa_heal", minLvl: 2, costRyo: 160, chakra: 24, category: "heal", baseHeal: 28, healStat: "mnd", healMult: 2.3, type: "nin", range: "Personale", targets: "Se stesso", name: "Rigenerazione Erbacea", formulaText: "Azione Bonus: Cura 28 + (Mente × 2.3) HP", desc: "Chakra curativo che rinforza i tessuti." }
];

const ARMOR_CATALOG = [
  { id: 'outfit_base', name: 'Abiti Civili / Tuta Base', rarity: 'Comune', weight: 1.0, defBonus: 0, speedBonus: 0, cost: 0, reqRank: 'Genin', minLvl: 1, effect: 'Nessun bonus', desc: 'Abiti leggeri standard.' },
  { id: 'outfit_genin', name: 'Uniforme Genin Rinforzata', rarity: 'Comune', weight: 2.5, defBonus: 1, speedBonus: 0, cost: 120, reqRank: 'Genin', minLvl: 1, effect: '+1 Difesa Taijutsu e Ninjutsu', desc: 'Tessuto trattato con piastre leggere.' },
  { id: 'outfit_cloak', name: 'Mantello del Viaggiatore Chakra', rarity: 'Non Comune', weight: 2.0, defBonus: 1, speedBonus: 2, cost: 280, reqRank: 'Genin', minLvl: 3, effect: '+1 Difese, +2m Velocità, -3 costo Chakra Jutsu', desc: 'Mantello intrecciato con fili conduttori di chakra.' },
  { id: 'outfit_chunin', name: 'Giubbotto Tattico Chunin', rarity: 'Rara', weight: 4.0, defBonus: 2, speedBonus: 0, cost: 550, reqRank: 'Chunin', minLvl: 5, effect: '+2 Difesa Taijutsu e Ninjutsu', desc: 'Corpetto imbottito d\'ordinanza con tasche per rotoli.' },
  { id: 'outfit_anbu', name: 'Corazza Leggera ANBU', rarity: 'Rara', weight: 3.5, defBonus: 2, speedBonus: 2, cost: 1100, reqRank: 'Jonin', minLvl: 10, effect: '+2 Difese, +2m Velocità', desc: 'Protezione d\'élite per operazioni ad alta velocità.' },
  { id: 'outfit_kage', name: 'Veste Cerimoniale del Kage', rarity: 'Leggendaria', weight: 3.0, defBonus: 4, speedBonus: 2, cost: 2600, reqRank: 'Kage', minLvl: 15, effect: '+4 Difese, +2m Velocità', desc: 'Intessuta con sigilli protettivi ancestrali.' }
];

const WEAPON_CATALOG = [
  { id: 'wep_kunai', name: "Kunai d'Ordinanza", rarity: 'Comune', hands: 1, useType: 'Mischia / Lancio', weight: 0.5, dmg: 6, maxRange: 8, rangeText: 'Mischia (2m) / Lancio (8m)', cost: 45, reqRank: 'Genin', minLvl: 1, effect: 'Arma standard: utilizzabile in mischia o lanciata', desc: 'Pugnale bilanciato da lancio e corpo a corpo.' },
  { id: 'wep_tanto', name: 'Tantō (Spada Corta Ninja)', rarity: 'Comune', hands: 1, useType: 'Mischia', weight: 1.5, dmg: 9, maxRange: 2, rangeText: 'Mischia (2m)', cost: 130, reqRank: 'Genin', minLvl: 2, effect: 'Lama rapida da ravvicinato', desc: 'Lama corta portata dietro la schiena.' },
  { id: 'wep_fuma', name: 'Fūma Shuriken Gigante', rarity: 'Non Comune', hands: 2, useType: 'Lancio', weight: 2.5, dmg: 13, maxRange: 14, rangeText: 'Lancio (14m)', cost: 240, reqRank: 'Genin', minLvl: 3, effect: 'Grande gittata di lancio', desc: 'Shuriken pieghevole a quattro lame ricurve.' },
  { id: 'wep_katana', name: 'Katana Infusa di Chakra', rarity: 'Rara', hands: 1, useType: 'Mischia', weight: 2.0, dmg: 14, maxRange: 2, rangeText: 'Mischia (2m)', cost: 480, reqRank: 'Chunin', minLvl: 5, effect: 'Conduce perfettamente il chakra', desc: 'Spada forgiata con metallo speciale conduttore.' },
  { id: 'wep_fan', name: 'Ventaglio Gigante da Guerra', rarity: 'Rara', hands: 2, useType: 'Mischia / Vento', weight: 4.5, dmg: 16, maxRange: 10, rangeText: 'Area (10m)', cost: 720, reqRank: 'Chunin', minLvl: 6, effect: 'Colpisce tutti i nemici (con Competenza)', desc: 'Genera raffiche taglienti ad ampio raggio.' },
  { id: 'wep_kubikiribocho', name: 'Kubikiribōchō (Mannaia Decapitatrice)', rarity: 'Leggendaria', hands: 2, useType: 'Mischia', weight: 7.5, dmg: 24, maxRange: 2, rangeText: 'Mischia (2m)', cost: 1650, reqRank: 'Jonin', minLvl: 10, effect: 'Ignora 20% Difesa nemica', desc: 'Una delle sette spade leggendarie della Nebbia.' },
  { id: 'wep_samehada', name: 'Samehada (Pelle di Squalo)', rarity: 'Leggendaria', hands: 2, useType: 'Mischia', weight: 8.0, dmg: 22, maxRange: 2, rangeText: 'Mischia (2m)', cost: 1900, reqRank: 'Jonin', minLvl: 12, effect: 'Assorbe +10 Chakra a ogni colpo a segno', desc: 'Spada senziente ricoperta di scaglie che divora il chakra.' },
  { id: 'wep_raijin', name: 'Spada del Dio del Fulmine (Raijin)', rarity: 'Leggendaria', hands: 1, useType: 'Mischia', weight: 2.0, dmg: 21, maxRange: 2, rangeText: 'Mischia (2m)', cost: 2400, reqRank: 'Kage', minLvl: 15, effect: '+1 Tiro, infligge danni elemento Fulmine', desc: 'Lama di puro chakra elettrico.' }
];

const CONSUMABLE_CATALOG = [
  { id: 'smoke_bomb', name: 'Bomba Fumogena', weight: 0.3, cost: 35, reqRank: 'Genin', minLvl: 1, desc: 'Infligge Accecato (-3 Tiro ai nemici per 2 round).' },
  { id: 'ninja_wire', name: 'Filo Ninja d\'Acciaio', weight: 0.4, cost: 40, reqRank: 'Genin', minLvl: 1, desc: 'Infligge Intrappolato (0m movimento e -3 Difese per 2 round).' },
  { id: 'paper_bomb', name: 'Carta Bomba Esplosiva', weight: 0.2, cost: 55, reqRank: 'Genin', minLvl: 1, desc: 'Aggiunge +4 al Tiro per Colpire del tuo attacco.' },
  { id: 'med_salve', name: 'Unguento Medico di Konoha', weight: 0.5, cost: 65, reqRank: 'Genin', minLvl: 1, desc: 'Ripristina subito +45 Punti Vita.' },
  { id: 'soldier_pill', name: 'Pillola del Soldato (Hyōrōgan)', weight: 0.2, cost: 80, reqRank: 'Genin', minLvl: 2, desc: 'Ripristina subito +45 Chakra.' }
];

const COMPETENCE_CATALOG = [
  { id: 'comp_thrown', name: 'Competenza: Armi da Lancio', minLvl: 1, costRyo: 120, desc: '+2 al Tiro per Colpire con Kunai e Fūma Shuriken.' },
  { id: 'comp_blades', name: 'Competenza: Spade & Lame Ninja', minLvl: 2, costRyo: 180, desc: '+2 al Tiro per Colpire con Tantō, Katana e Raijin.' },
  { id: 'comp_armor', name: 'Competenza: Armature & Protezioni', minLvl: 3, costRyo: 220, desc: '+1 Difesa Taijutsu e -1.5 kg sul peso dell\'armatura.' },
  { id: 'comp_fans', name: 'Competenza: Ventagli da Guerra', minLvl: 5, costRyo: 380, desc: '+2 al Tiro e attacco ad Area con il Ventaglio Gigante.' },
  { id: 'comp_heavy_blades', name: 'Competenza: Spadoni della Nebbia', minLvl: 8, costRyo: 650, desc: '+2 al Tiro e attiva gli effetti speciali degli spadoni leggendari.' }
];

const STATUS_CATALOG = {
  burned:    { icon: '🔥', name: 'Ustionato', desc: 'Subisce 8 danni da fuoco fissi alla fine di ogni turno.' },
  slowed:    { icon: '🐌', name: 'Rallentato', desc: 'Velocità dimezzata e -2 Difesa Taijutsu.' },
  paralyzed: { icon: '⚡', name: 'Paralizzato', desc: '-3 Tiro per Colpire e -2 Difesa Taijutsu/Ninjutsu.' },
  blinded:   { icon: '🌫️', name: 'Accecato', desc: '-3 Tiro per Colpire per la durata dello status.' },
  trapped:   { icon: '⛓️', name: 'Intrappolato', desc: 'Movimento 0m, -3 Tiro/Difese e +140% Genjutsu alle armi.' },
  exposed:   { icon: '🎯', name: 'Esposto', desc: 'Guardia aperta: -3 Difesa Taijutsu e Ninjutsu.' }
};

const BASIC_JUTSUS = [
  { id: 'bunshin', name: 'Tecnica della Moltiplicazione del Corpo (Bunshin)', type: 'gen', category: 'shield', minLvl: 1, costRyo: 0, chakra: 10, cooldown: 2, range: 'Personale', targets: 'Se stesso', bonusStat: 'defAll', bonusVal: 2, duration: 2, formulaText: 'Azione Bonus: +2 a tutte le Difese per 2 round', desc: 'Tecnica fondamentale dell\'Accademia: sdoppia la tua immagine creando copie illusorie intangibili che confondono la mira degli avversari, aumentando tutte le tue Difese di +2 per 2 round.' },
  { id: 'kawarimi', name: 'Tecnica della Sostituzione del Corpo (Kawarimi)', type: 'agi', category: 'reaction', minLvl: 1, costRyo: 50, chakra: 14, cooldown: 3, range: 'Personale', targets: 'Se stesso (Reazione)', bonusVal: 4, formulaText: 'Reazione: +4 Difesa contro l\'attacco in arrivo (+ scatto 2m se schivi)', desc: 'Reazione istantanea dell\'Accademia: quando un nemico sta per colpirti, sostituisci al volo il tuo corpo con un tronco lasciando una nuvola di fumo. Conferisce +4 alla Difesa contro quell\'attacco e ti permette di scattare di 2m se lo schivi.' },
  { id: 'henge', name: 'Tecnica della Trasformazione (Henge no Jutsu)', type: 'gen', category: 'buff', minLvl: 1, costRyo: 50, chakra: 10, cooldown: 2, range: 'Personale', targets: 'Se stesso', bonusStat: 'hit', bonusVal: 3, duration: 2, formulaText: 'Azione Bonus: +3 Tiro per Colpire per 2 round', desc: 'Tecnica base dell\'Accademia: avvolgi il corpo nel chakra per assumere l\'aspetto di un oggetto o di un altro individuo, cogliendo il nemico di sorpresa e guadagnando +3 al Tiro per Colpire per 2 round.' },
  { id: 'water_walk', name: 'Camminata sull\'Acqua e sugli Alberi (Suimen Hokō)', type: 'nin', category: 'buff', minLvl: 1, costRyo: 60, chakra: 12, cooldown: 3, range: 'Personale', targets: 'Se stesso', bonusStat: 'speedAndHit', bonusVal: 2, duration: 3, formulaText: 'Azione Bonus: +2m Velocità e +2 Tiro per 3 round', desc: 'Esercizio avanzato di controllo del chakra: concentra un flusso costante sotto la pianta dei piedi per muoverti senza sforzo su acqua e superfici instabili, ottenendo +2m di Velocità e +2 al Tiro per 3 round.' },
  { id: 'kai', name: 'Liberazione (Kai)', type: 'gen', category: 'heal', minLvl: 1, costRyo: 80, chakra: 15, cooldown: 2, range: 'Personale', targets: 'Se stesso', baseHeal: 5, healStat: 'mnd', healMult: 0.5, cleanse: true, formulaText: 'Azione Bonus: Dissolve Genjutsu e tutti gli Status Negativi', desc: 'Tecnica di rilascio insegnata all\'Accademia: arresta il flusso del chakra con il Sigillo della Tigre e lo rilascia di colpo, spezzando istantaneamente illusioni, paralisi, accecamenti e trappole attive su di te.' },
  { id: 'konoha_senpu', name: 'Vortice della Foglia (Konoha Senpū)', type: 'tai', category: 'damage', minLvl: 1, costRyo: 85, chakra: 14, cooldown: 1, range: 'Mischia (2m)', targets: '1 Bersaglio', baseDmg: 10, scaleStat: 'tai', scaleMult: 1.7, formulaText: 'Azione: 10 + (Taijutsu × 1.7)', desc: 'Arte marziale classica di Konoha: scatti in avanti eseguendo un calcio rotante basso e alto in rapida successione per spezzare la guardia di un nemico adiacente.' },
  { id: 'shishi_rendan', name: 'Raffica del Leone (Shishi Rendan)', type: 'tai', category: 'damage', minLvl: 4, costRyo: 260, chakra: 24, cooldown: 2, range: 'Mischia (2m)', targets: '1 Bersaglio', reqJutsu: 'konoha_senpu', baseDmg: 16, scaleStat: 'tai', scaleMult: 2.2, formulaText: 'Azione: 16 + (Taijutsu × 2.2)', desc: 'Combinazione acrobatica ad alta velocità: lanci l\'avversario in aria con un montante e lo colpisci ripetutamente prima di schiantarlo al suolo con un calcio discendente.' },
  { id: 'omote_renge', name: 'Loto Frontale (Omote Renge)', type: 'tai', category: 'damage', minLvl: 8, costRyo: 680, chakra: 42, cooldown: 3, range: 'Mischia (2m)', targets: '1 Bersaglio', reqJutsu: 'shishi_rendan', baseDmg: 28, scaleStat: 'tai', scaleMult: 2.8, formulaText: 'Azione: 28 + (Taijutsu × 2.8)', desc: 'Tecnica proibita delle Porte Interne: avvolgi il nemico nelle bende e lo trascini in una spirale vertiginosa verso il terreno, infliggendo danni fisici devastanti.' },
  { id: 'inner_gates', name: 'Apertura delle Porte Interne (Hachimon)', type: 'tai', category: 'buff', minLvl: 11, costRyo: 1200, chakra: 55, cooldown: 5, range: 'Personale', targets: 'Se stesso', reqJutsu: 'omote_renge', bonusStat: 'speedAndHit', bonusVal: 5, duration: 3, formulaText: 'Azione Bonus: +5m Velocità e +5 Tiro per 3 round', desc: 'Rimuove i limitatori cerebrali del flusso di chakra nel corpo: i muscoli lavorano al massimo potenziale garantendo +5m di Velocità e +5 al Tiro per Colpire per 3 round.' },
  { id: 'kage_bunshin', name: 'Moltiplicazione Superiore del Corpo (Kage Bunshin)', type: 'nin', category: 'buff', minLvl: 3, costRyo: 240, chakra: 26, cooldown: 3, range: 'Personale', targets: 'Se stesso', reqJutsu: 'bunshin', bonusStat: 'hit', bonusVal: 4, duration: 3, formulaText: 'Azione Bonus: +4 Tiro per Colpire per 3 round', desc: 'Tecnica proibita del Secondo Hokage: divide equamente il tuo chakra per creare cloni reali e tangibili che fiancheggiano il nemico, offrendo +4 al Tiro per Colpire per 3 round.' },
  { id: 'rasengan', name: 'Rasengan (Sfera Spirale)', type: 'nin', category: 'damage', minLvl: 6, costRyo: 580, chakra: 36, cooldown: 2, range: 'Mischia (2m)', targets: '1 Bersaglio', baseDmg: 24, scaleStat: 'nin', scaleMult: 2.5, formulaText: 'Azione: 24 + (Ninjutsu × 2.5)', desc: 'Manipolazione della forma al massimo livello: comprimi una sfera di chakra purissimo rotante nel palmo della mano che esplode all\'impatto travolgendo il nemico.' },
  { id: 'kuchiyose', name: 'Tecnica del Richiamo (Kuchiyose no Jutsu)', type: 'nin', category: 'damage', minLvl: 9, costRyo: 950, chakra: 52, cooldown: 4, range: 'Medio (14m)', targets: 'Area (Tutti i Nemici)', baseDmg: 30, scaleStat: 'nin', scaleMult: 2.7, formulaText: 'Azione: 30 + (Ninjutsu × 2.7) su tutti i nemici', desc: 'Patto di sangue spazio-temporale: evochi una creatura guardiana colossale sull\'arena che abbatte con un solo colpo tutti i nemici presenti.' },

  { id: 'kokohi', name: 'Illusione del Falso Ambiente (Kokohi)', type: 'gen', category: 'debuff', minLvl: 2, costRyo: 140, chakra: 18, cooldown: 2, range: 'Medio (14m)', targets: '1 Bersaglio', statusId: 'blinded', duration: 2, formulaText: 'Azione: Status Accecato (-3 Tiro) per 2 round', desc: 'Altera la percezione visiva e spaziale del bersaglio sovrapponendo immagini false al campo di battaglia: infligge lo status Accecato (-3 al Tiro per Colpire per 2 round).' },
  { id: 'magen_jubaku', name: 'Illusione Demoniaca: Prigione dell\'Albero (Jubaku Satsu)', type: 'gen', category: 'debuff', minLvl: 5, costRyo: 420, chakra: 30, cooldown: 3, range: 'Medio (14m)', targets: '1 Bersaglio', reqJutsu: 'kokohi', statusId: 'trapped', duration: 2, formulaText: 'Azione: Status Intrappolato (0m movimento, -3 Difese) per 2 round', desc: 'Illusione paralizzante di Konoha: il nemico crede di essere avvolto dalle radici di un grande albero e resta bloccato sul posto. Infligge Intrappolato (movimento ridotto a 0m e -3 alle Difese per 2 round).' },
  { id: 'nehan_shoja', name: 'Illusione del Tempio del Nirvana (Nehan Shōja)', type: 'gen', category: 'debuff', minLvl: 10, costRyo: 1050, chakra: 48, cooldown: 4, range: 'Lungo (18m)', targets: 'Area (Tutti i Nemici)', reqJutsu: 'magen_jubaku', statusId: 'paralyzed', duration: 2, formulaText: 'Azione: Status Paralizzato (-3 Tiro, -2 Difese) per 2 round', desc: 'Tecnica illusoria ad ampio raggio: una pioggia di candide piume cala dal cielo inducendo un torpore profondo su tutti i nemici, infliggendo Paralizzato (-3 Tiro e -2 Difese per 2 round).' },
  { id: 'iryo_mystic_palm', name: 'Palmo Mistico (Shōsen Jutsu)', type: 'nin', category: 'heal', minLvl: 1, costRyo: 110, chakra: 20, cooldown: 2, range: 'Mischia (4m)', targets: 'Se stesso o 1 Alleato', baseHeal: 24, healStat: 'mnd', healMult: 2.2, formulaText: 'Azione Bonus: Cura 24 + (Mente × 2.2) HP', desc: 'Arte medica fondamentale di Tsunade e Sakura: concentra chakra verde rigenerante sulle ferite per accelerare la coagulazione e ripristinare subito 24 + (Mente × 2.2) Punti Vita.' },
  { id: 'iryo_cherry_impact', name: 'Impatto dei Fiori di Ciliegio (Ōkashō)', type: 'tai', category: 'damage', minLvl: 3, costRyo: 260, chakra: 26, cooldown: 2, range: 'Mischia (2m)', targets: '1 Bersaglio', baseDmg: 14, scaleStat: 'tai', scaleMult: 2.3, formulaText: 'Azione: 14 + (Taijutsu × 2.3)', desc: 'Controllo perfetto del chakra nel pugno: accumuli chakra al massimo e lo rilasci all\'istante dell\'impatto, scagliando via il bersaglio con una forza esplosiva devastante anche a mani nude.' },
  { id: 'iryo_deep_cure', name: 'Estrazione del Veleno & Rigenerazione Cellulare', type: 'nin', category: 'heal', minLvl: 6, costRyo: 520, chakra: 38, cooldown: 3, range: 'Mischia (4m)', targets: 'Se stesso o 1 Alleato', reqJutsu: 'iryo_mystic_palm', baseHeal: 52, healStat: 'mnd', healMult: 3.0, cleanse: true, formulaText: 'Azione Bonus: Cura 52 + (Mente × 3.0) HP + Rimuove Status', desc: 'Chirurgia avanzata del chakra: estrae tossine e rigenera i tessuti danneggiati, curando 52 + (Mente × 3.0) Punti Vita e rimuovendo contemporaneamente qualsiasi status negativo attivo.' },
  { id: 'iryo_byakugo', name: 'Sigillo della Forza di un Centinaio (Byakugō no In)', type: 'nin', category: 'buff', minLvl: 10, costRyo: 1400, chakra: 60, cooldown: 5, range: 'Personale', targets: 'Se stesso', reqJutsu: 'iryo_deep_cure', bonusStat: 'byakugo', bonusVal: 5, duration: 4, formulaText: 'Azione Bonus: +5 Tiro/Difesa/Danno e +25 HP/turno per 4 round', desc: 'Libera la riserva di chakra accumulata nel rombo sulla fronte: per 4 round ottieni +5 a Tiro, Difese e danni fisici, rigenerando automaticamente +25 Punti Vita alla fine di ogni tuo turno.' },
  { id: 'iryo_byakugo_awakened', name: 'Arte della Rinascita: Marchi Neri del Byakugō', type: 'nin', category: 'buff', minLvl: 15, costRyo: 2800, chakra: 85, cooldown: 6, range: 'Personale', targets: 'Se stesso', reqJutsu: 'iryo_byakugo', bonusStat: 'byakugo', bonusVal: 8, duration: 4, formulaText: 'Azione Bonus: +8 Tiro/Difesa/Danno e +25 HP/turno per 4 round', desc: 'Stadio supremo di Tsunade e Sakura: i marchi neri si espandono su tutto il corpo attivando la rigenerazione istantanea senza sigilli (+25 HP/turno e +8 a Tiro, Difese e danni fisici per 4 round).' }
];

const ELEMENT_JUTSUS = [
  { id: 'katon_fireball', name: 'Arte del Fuoco: Palla di Fuoco Suprema (Gōkakyū)', type: 'nin', category: 'damage', reqElement: 'Fuoco', minLvl: 2, costRyo: 150, chakra: 18, cooldown: 1, range: 'Medio (14m)', targets: '1 Bersaglio', baseDmg: 15, scaleStat: 'nin', scaleMult: 1.9, statusChance: 'burned', formulaText: 'Azione: 15 + (Ninjutsu × 1.9) + Status Ustionato', desc: 'Tecnica tradizionale del Clan Uchiha: impasti chakra infuocato nei polmoni e soffi una gigantesca sfera di fiamme che avvolge un nemico, infliggendo lo status Ustionato (8 danni da fuoco fissi a fine turno).' },
  { id: 'katon_ash_guard', name: 'Arte del Fuoco: Nube di Cenere Ardente (Haisekishō)', type: 'nin', category: 'reaction', reqElement: 'Fuoco', minLvl: 4, costRyo: 280, chakra: 18, cooldown: 3, range: 'Personale', targets: 'Se stesso (Reazione)', bonusVal: 4, formulaText: 'Reazione: +4 Difesa contro attacchi in arrivo', desc: 'Reazione difensiva del Fuoco: quando vieni attaccato, esali una densa nube di cenere incandescente e polvere da sparo che acceca la visuale dell\'assalitore, conferendo +4 alla Difesa contro quel colpo.' },
  { id: 'katon_phoenix', name: 'Arte del Fuoco: Fiamme della Fenice (Hōsenka)', type: 'nin', category: 'damage', reqElement: 'Fuoco', reqJutsu: 'katon_fireball', minLvl: 5, costRyo: 360, chakra: 26, cooldown: 2, range: 'Lungo (18m)', targets: 'Area (Tutti i Nemici)', baseDmg: 18, scaleStat: 'nin', scaleMult: 2.0, formulaText: 'Azione: 18 + (Ninjutsu × 2.0) su tutti i nemici', desc: 'Sputi una raffica rapida di decine di piccole sfere infuocate che piovono come meteore su tutti i nemici nell\'arena, colpendo anche chi tenta di nascondersi.' },
  { id: 'katon_dragon', name: 'Arte del Fuoco: Drago Supremo di Fuoco (Gōryūka)', type: 'nin', category: 'damage', reqElement: 'Fuoco', reqJutsu: 'katon_phoenix', minLvl: 10, costRyo: 980, chakra: 46, cooldown: 3, range: 'Lungo (20m)', targets: '1 Bersaglio', baseDmg: 34, scaleStat: 'nin', scaleMult: 2.9, statusChance: 'burned', formulaText: 'Azione: 34 + (Ninjutsu × 2.9) + Status Ustionato', desc: 'Tecnica avanzata di altissima temperatura: scagli un colossale drago di fiamme bianche che incenerisce il bersaglio e lo lascia avvolto nello status Ustionato (8 danni da fuoco fissi a fine turno).' },

  { id: 'suiton_bullet', name: 'Arte dell\'Acqua: Proiettile Acquatico (Suiryūdan)', type: 'nin', category: 'damage', reqElement: 'Acqua', minLvl: 2, costRyo: 150, chakra: 18, cooldown: 1, range: 'Medio (14m)', targets: '1 Bersaglio', baseDmg: 14, scaleStat: 'nin', scaleMult: 1.9, formulaText: 'Azione: 14 + (Ninjutsu × 1.9)', desc: 'Condensi l\'umidità circostante in un getto d\'acqua ad altissima pressione simile a un proiettile perforante che colpisce con precisione un avversario a media distanza.' },
  { id: 'suiton_wall', name: 'Arte dell\'Acqua: Barriera Acquatica (Suijinheki)', type: 'nin', category: 'reaction', reqElement: 'Acqua', minLvl: 4, costRyo: 280, chakra: 18, cooldown: 3, range: 'Personale', targets: 'Se stesso (Reazione)', bonusVal: 5, formulaText: 'Reazione: +5 Difesa contro attacchi in arrivo', desc: 'Reazione difensiva dell\'Acqua: alzi istantaneamente un muro d\'acqua vorticante intorno a te nel momento dell\'impatto, assorbendo l\'energia del colpo e garantendo +5 alla Difesa.' },
  { id: 'suiton_vortex', name: 'Arte dell\'Acqua: Grande Vortice (Daibakufu)', type: 'nin', category: 'damage', reqElement: 'Acqua', reqJutsu: 'suiton_bullet', minLvl: 9, costRyo: 880, chakra: 44, cooldown: 3, range: 'Lungo (18m)', targets: 'Area (Tutti i Nemici)', baseDmg: 28, scaleStat: 'nin', scaleMult: 2.6, formulaText: 'Azione: 28 + (Ninjutsu × 2.6) su tutti i nemici', desc: 'Scateni una gigantesca onda anomala vorticante che inonda l\'intero campo di battaglia travolgendo contemporaneamente tutti i nemici presenti.' },

  { id: 'futon_breakthrough', name: 'Arte del Vento: Distruzione Violenta (Toppa)', type: 'nin', category: 'damage', reqElement: 'Vento', minLvl: 2, costRyo: 150, chakra: 18, cooldown: 1, range: 'Medio (12m)', targets: 'Area (Tutti i Nemici)', baseDmg: 13, scaleStat: 'nin', scaleMult: 1.8, formulaText: 'Azione: 13 + (Ninjutsu × 1.8) ad Area', desc: 'Soffi una raffica di vento tagliente a ventaglio che spazza l\'arena colpendo tutti i nemici davanti a te e spegnendo le fiamme minori.' },
  { id: 'futon_wind_shield', name: 'Arte del Vento: Raffica Deviante (Reppūshō)', type: 'nin', category: 'reaction', reqElement: 'Vento', minLvl: 4, costRyo: 280, chakra: 18, cooldown: 3, range: 'Personale', targets: 'Se stesso (Reazione)', bonusVal: 5, formulaText: 'Reazione: +5 Difesa contro attacchi in arrivo', desc: 'Reazione difensiva del Vento: con un battito delle mani generi una corrente d\'aria tagliente verticale che devia kunai, shuriken e proiettili elementali (+5 alla Difesa).' },
  { id: 'futon_rasenshuriken', name: 'Arte del Vento: Rasenshuriken', type: 'nin', category: 'damage', reqElement: 'Vento', reqJutsu: 'futon_breakthrough', minLvl: 12, costRyo: 1650, chakra: 62, cooldown: 4, range: 'Lungo (18m)', targets: '1 Bersaglio', baseDmg: 42, scaleStat: 'nin', scaleMult: 3.3, formulaText: 'Azione: 42 + (Ninjutsu × 3.3) Danno Supremo', desc: 'Tecnica proibita che unisce il Rasengan all\'elemento Vento: scagli uno shuriken rotante di chakra che esplode in milioni di micro-lame capaci di recidere i canali del chakra.' },

  { id: 'doton_wall', name: 'Arte della Terra: Muro di Roccia (Doryūheki)', type: 'nin', category: 'reaction', reqElement: 'Terra', minLvl: 2, costRyo: 160, chakra: 16, cooldown: 3, range: 'Personale', targets: 'Se stesso (Reazione)', bonusVal: 5, formulaText: 'Reazione: +5 Difesa contro l\'attacco nemico', desc: 'Reazione difensiva della Terra: batti le mani al suolo o sputi fango indurito di chakra per far emergere all\'istante una spessa parete di pietra che blocca l\'attacco (+5 alla Difesa).' },
  { id: 'doton_swamp', name: 'Arte della Terra: Palude degli Inferi (Yomi Numa)', type: 'nin', category: 'debuff', reqElement: 'Terra', minLvl: 5, costRyo: 360, chakra: 26, cooldown: 3, range: 'Medio (14m)', targets: '1 Bersaglio', statusId: 'slowed', duration: 2, formulaText: 'Azione: Status Rallentato (Vel. dimezzata, -2 Difesa) per 2 round', desc: 'Trasforma il terreno sotto i piedi del nemico in una palude fangosa senza fondo: infligge lo status Rallentato (Velocità dimezzata e -2 Difesa Taijutsu per 2 round).' },
  { id: 'doton_golem', name: 'Arte della Terra: Golem di Pietra', type: 'nin', category: 'damage', reqElement: 'Terra', reqJutsu: 'doton_wall', minLvl: 9, costRyo: 900, chakra: 44, cooldown: 3, range: 'Mischia (4m)', targets: '1 Bersaglio', baseDmg: 32, scaleStat: 'nin', scaleMult: 2.8, formulaText: 'Azione: 32 + (Ninjutsu × 2.8)', desc: 'Plasmi la roccia dell\'arena dando vita a un colosso di pietra armato di pugni titanici che schiaccia il bersaglio con una forza inarrestabile.' },
  { id: 'doton_mountain', name: 'Arte della Terra: Prigione dei Pilastri Montani (Sando no Jutsu)', type: 'nin', category: 'damage', reqElement: 'Terra', reqJutsu: 'doton_golem', minLvl: 12, costRyo: 1550, chakra: 58, cooldown: 4, range: 'Lungo (20m)', targets: 'Area (Tutti i Nemici)', baseDmg: 40, scaleStat: 'nin', scaleMult: 3.2, formulaText: 'Azione: 40 + (Ninjutsu × 3.2) su tutti i nemici', desc: 'Tecnica suprema della Terra: sollevi due gigantesche pareti montuose ai lati dell\'arena che si chiudono schiacciando contemporaneamente tutti i nemici presenti.' },

  { id: 'raiton_false_darkness', name: 'Arte del Fulmine: Oscurità Falsa (Gian)', type: 'nin', category: 'damage', reqElement: 'Fulmine', minLvl: 2, costRyo: 150, chakra: 18, cooldown: 1, range: 'Lungo (16m)', targets: '1 Bersaglio', baseDmg: 15, scaleStat: 'nin', scaleMult: 1.9, formulaText: 'Azione: 15 + (Ninjutsu × 1.9)', desc: 'Scagli una lancia di fulmini ad altissima velocità che attraversa il campo in linea retta perforando le difese di terra e colpendo un bersaglio lontano.' },
  { id: 'raiton_static_guard', name: 'Arte del Fulmine: Scarica Difensiva (Raiton Kekkai)', type: 'nin', category: 'reaction', reqElement: 'Fulmine', minLvl: 4, costRyo: 280, chakra: 18, cooldown: 3, range: 'Personale', targets: 'Se stesso (Reazione)', bonusVal: 4, formulaText: 'Reazione: +4 Difesa contro attacchi in arrivo', desc: 'Reazione difensiva del Fulmine: rilasci un arco elettrico ad alta tensione intorno al tuo corpo al momento dell\'attacco, intorpidendo l\'assalitore e conferendo +4 alla Difesa.' },
  { id: 'raiton_chidori', name: 'Mille Falchi / Taglio del Fulmine (Chidori)', type: 'nin', category: 'damage', reqElement: 'Fulmine', reqJutsu: 'raiton_false_darkness', minLvl: 6, costRyo: 580, chakra: 36, cooldown: 2, range: 'Mischia (2m)', targets: '1 Bersaglio', baseDmg: 26, scaleStat: 'nin', scaleMult: 2.6, formulaText: 'Azione: 26 + (Ninjutsu × 2.6) Alta Perforazione', desc: 'Tecnica originale di Kakashi: concentri un\'enorme scarica di chakra Fulmine nel palmo scattando a velocità fulminea per trafiggere il bersaglio.' },
  { id: 'raiton_kirin', name: 'Arte del Fulmine: Kirin (Saetta Celeste)', type: 'nin', category: 'damage', reqElement: 'Fulmine', reqJutsu: 'raiton_chidori', minLvl: 12, costRyo: 1650, chakra: 64, cooldown: 4, range: 'Lungo (22m)', targets: 'Area (Tutti i Nemici)', baseDmg: 44, scaleStat: 'nin', scaleMult: 3.4, formulaText: 'Azione: 44 + (Ninjutsu × 3.4) Danno Supremo ad Area', desc: 'Tecnica suprema di Sasuke: manipola i fulmini naturali dalle nubi temporalesche facendoli abbattere come un drago celeste sull\'intera arena.' }
];

const ACADEMY_LESSONS = {
  ACADEMY_1: {
    title: "Accademia Lezione 1: Le Tre Tecniche Base (Sanshin no Jutsu)",
    biome: "forest",
    client: "Maestro Iruka Umino (Accademia Ninja)",
    difficultyStars: 1,
    rewardRyo: 35,
    rewardExp: 50,
    freeJutsus: ['kawarimi', 'henge'],
    lessonStep: 1,
    startLocation: "🏫 Aula Principale dell'Accademia — Il Maestro Iruka è alla cattedra con tre pergamene aperte davanti alla lavagna.",
    stages: [
      {
        type: "dialogue",
        location: "📖 Spiegazione dei Sigilli — Cattedra del Maestro Iruka",
        desc: "Iruka mostra lentamente i movimenti delle mani davanti a te affinché tu possa memorizzarli.",
        npcName: "Maestro Iruka",
        npcOpening: "«Ascolta bene, oggi impariamo i sigilli delle tre tecniche fondamentali: 1) Per la Moltiplicazione (Bunshin) si usa il sigillo della Pecora per sdoppiare la propria immagine illusoria; 2) Per la Sostituzione (Kawarimi, una Reazione difensiva!) si concatenano Pecora → Cinghiale → Toro → Cane → Serpente per scambiarsi al volo con un tronco; 3) Per la Trasformazione (Henge, Azione Bonus) si chiude con Cane → Cinghiale → Pecora avvolgendo tutto il corpo nel chakra. È tutto chiaro?»",
        npcTopics: {
          ask: "«Perfetto, passiamo alla prova pratica!»",
          persuade: "«Perfetto, passiamo alla prova pratica!»",
          threaten: "«Perfetto, passiamo alla prova pratica!»"
        }
      },
      {
        type: "skill_check",
        location: "🪵 Cortile d'Esercitazione — Pratica di Trasformazione e Sostituzione",
        desc: "Iruka batte le mani: «Ora tocca a te! Esegui i sigilli che ti ho mostrato: trasformati (Henge) per mimetizzarti e poi usa la Sostituzione (Kawarimi) con il tronco appena lancio questo kunai di legno!»",
        stat: "agi",
        statLabel: "🥾 Agilità (Esecuzione dei Sigilli)",
        dc: 9,
        successText: "Esegui la sequenza Pecora → Cinghiale → Toro → Cane → Serpente senza esitazioni! Quando il kunai di legno colpisce il bersaglio, al tuo posto resta solo un tronco con una nuvoletta di fumo bianco.",
        failText: "La trasformazione riesce bene, mentre nello scambio con il tronco esiti di un istante: «Buon inizio! Ora proviamo in un breve duello dimostrativo!»"
      }
    ],
    combatLocation: "🏯 Cortile dell'Accademia — Duello Dimostrativo col Clone",
    enemies: [{ name: "Clone Illusorio del Maestro Iruka", role: "Taijutser", element: "Vento", gx: 9, gy: 4 }]
  },
  ACADEMY_2: {
    title: "Accademia Lezione 2: Controllo del Chakra & Shurikenjutsu",
    biome: "forest",
    client: "Istruttore di Controllo Chakra (Accademia Ninja)",
    difficultyStars: 1,
    rewardRyo: 55,
    rewardExp: 65,
    freeJutsus: ['water_walk'],
    freeComp: 'comp_thrown',
    lessonStep: 2,
    startLocation: "💧 Vasca d'Addestramento dell'Accademia — L'istruttore cammina serenamente sulla superficie dell'acqua.",
    stages: [
      {
        type: "dialogue",
        location: "🌊 Spiegazione del Flusso Costante — Bordo della Vasca",
        desc: "L'istruttore ti mostra come il chakra sotto la pianta dei piedi crea un sottile cuscinetto stabile.",
        npcName: "Istruttore d'Accademia",
        npcOpening: "«Guarda bene i miei piedi: per camminare sui tronchi (Kinobori) o sull'acqua (Suimen Hokō) si usa il sigillo della Tigre per concentrare il chakra e rilasciarlo in modo costante e regolare sotto le piante. Lo stesso principio vale quando infondi chakra su un Kunai prima di lanciarlo per renderlo preciso e letale. È tutto chiaro?»",
        npcTopics: {
          ask: "«Perfetto, passiamo alla prova pratica!»",
          persuade: "«Perfetto, passiamo alla prova pratica!»",
          threaten: "«Perfetto, passiamo alla prova pratica!»"
        }
      },
      {
        type: "skill_check",
        location: "🎯 Bersagli sull'Acqua — Esercizio di Equilibrio e Lancio",
        desc: "Forma il sigillo della Tigre, sali sulla superficie dell'acqua e lancia i Kunai contro i tre bersagli oscillanti.",
        stat: "mnd",
        statLabel: "🧠 Mente (Controllo del Chakra & Mira)",
        dc: 10,
        successText: "Resti perfettamente saldo sull'acqua e centri tutti e tre i bersagli al centro!",
        failText: "Un piede affonda fino alla caviglia mentre lanci, ma recuperi subito l'equilibrio prima di cadere."
      }
    ],
    combatLocation: "🏯 Cortile dell'Accademia — Esercitazione di Tiro",
    enemies: [{ name: "Istruttore di Shurikenjutsu", role: "Ibrido", element: "Terra", gx: 9, gy: 4 }]
  },

  ACADEMY_3: {
    title: "Accademia Lezione 3: Esame Finale & Liberazione (Kai)",
    biome: "forest",
    client: "Commissione d'Esame dell'Accademia Ninja",
    difficultyStars: 2,
    rewardRyo: 85,
    rewardExp: 85,
    freeJutsus: ['kai'],
    bonusStatPoint: 1,
    lessonStep: 3,
    startLocation: "🎓 Aula d'Esame Finale — Il Maestro Esaminatore ti illustra l'ultima tecnica obbligatoria per il diploma.",
    stages: [
      {
        type: "dialogue",
        location: "👁️ Spiegazione della Liberazione — Aula d'Esame",
        desc: "Il Maestro ti mostra il Sigillo della Tigre spiegato nei dettagli.",
        npcName: "Maestro Esaminatore",
        npcOpening: "«Ricorda questa regola d'oro: un Genjutsu non colpisce il corpo, ma altera il flusso del chakra nei tuoi nervi cranici per ingannare i sensi. Quando ti accorgi di un'anomalia, devi fermare completamente il tuo chakra, unire le mani nel Sigillo della Tigre e rilasciare un'onda improvvisa gridando: KAI! È tutto chiaro?»",
        npcTopics: {
          ask: "«Perfetto, passiamo alla prova pratica!»",
          persuade: "«Perfetto, passiamo alla prova pratica!»",
          threaten: "«Perfetto, passiamo alla prova pratica!»"
        }
      },
      {
        type: "skill_check",
        location: "🐯 Prova Pratica — Rottura del Genjutsu con Kai",
        desc: "L'aula si avvolge in una nebbia illusoria: chiudi gli occhi, unisci le mani nel Sigillo della Tigre e grida «KAI!».",
        stat: "gen",
        statLabel: "👁️ Genjutsu (Liberazione Kai)",
        dc: 10,
        successText: "«KAI!» — L'onda di chakra dissipa all'istante l'illusione! Il Maestro Esaminatore annuisce approvato!",
        failText: "Impieghi un paio di secondi a stabilizzare il flusso, ma riesci comunque a spezzare l'illusione!"
      }
    ],
    combatLocation: "🏯 Cortile dell'Accademia — Duello di Diploma",
    enemies: [{ name: "Maestro Esaminatore", role: "Ibrido", element: "Fuoco", gx: 9, gy: 4 }]
  }
};

const MISSION_RANK_RULES = {
  D: { reqRank: 'Genin', minLvl: 1, minStars: 1, maxStars: 2, label: 'Grado D (Genin)' },
  C: { reqRank: 'Genin', minLvl: 3, minStars: 2, maxStars: 3, label: 'Grado C (Genin Lv.3+)' },
  B: { reqRank: 'Chunin', minLvl: 5, minStars: 3, maxStars: 4, label: 'Grado B (Chunin)' },
  A: { reqRank: 'Jonin', minLvl: 10, minStars: 4, maxStars: 5, label: 'Grado A (Jonin)' },
  S: { reqRank: 'Kage', minLvl: 15, minStars: 5, maxStars: 5, label: 'Grado S (Kage)' },
  EXAM_CHUNIN: { reqRank: 'Genin', minLvl: 5, label: '🎓 Esame Chunin (Livello 5+)' },
  EXAM_JONIN:  { reqRank: 'Chunin', minLvl: 10, label: '🎓 Esame Jonin (Livello 10+)' },
  EXAM_KAGE:   { reqRank: 'Jonin', minLvl: 15, label: '🎓 Nomina a Kage (Livello 15+)' }
};

const MISSIONS_BY_RANK = {
  D: [{ title: "Pattuglia ai Confini del Bosco", biome: "forest", client: "Ufficio Missioni", difficultyStars: 1, rewardRyo: 55, rewardExp: 50, startLocation: "🌲 Sentiero Est — Segnalati banditi vicino al bosco.", stages: [{ type: "skill_check", location: "🌿 Boscaglia Fitta", desc: "Avvicinati senza fare rumore.", stat: "agi", statLabel: "🥾 Agilità", dc: 10, stealthDamage: 12, successText: "Colpisci di sorpresa (-12 HP)!", failText: "Un ramo spezzato ti tradisce!" }], combatLocation: "🏯 Radura nel Bosco", enemies: [{ name: "Bandito dei Boschi", role: "Taijutser", element: "Terra", gx: 9, gy: 4 }] }],
  C: [{ title: "Scorta al Mercante di Spezie", biome: "forest", client: "Gilda dei Mercanti", difficultyStars: 2, rewardRyo: 110, rewardExp: 85, startLocation: "🐎 Strada Commerciale — Scorta un carro fino al ponte.", stages: [{ type: "skill_check", location: "🌉 Ponte Vecchio", desc: "Ispeziona il passaggio per eventuali trappole.", stat: "mnd", statLabel: "🧠 Mente", dc: 11, successText: "Disinneschi due carte bomba!", failText: "Una trappola esplode (-15 HP)!" }], combatLocation: "🏯 Presidio di Confine", enemies: [{ name: "Ninja Traditore", role: "Ninjutser", element: "Fuoco", gx: 9, gy: 3 }, { name: "Predone", role: "Taijutser", element: "Vento", gx: 10, gy: 5 }] }],
  B: [{ title: "Intercettazione del Corriere Segreto", biome: "forest", client: "Comando Chunin", difficultyStars: 3, rewardRyo: 220, rewardExp: 140, startLocation: "🌑 Foresta Nebbiosa — Intercetta la spia nemica.", stages: [{ type: "skill_check", location: "🌲 Chiome degli Alberi", desc: "Insegui la spia ad alta velocità.", stat: "agi", statLabel: "🥾 Agilità", dc: 13, stealthDamage: 18, successText: "Colpisci la spia in volo (-18 HP)!", failText: "La spia lancia fumogeni!" }], combatLocation: "🏯 Radura del Tempio", enemies: [{ name: "Spia Infiltrata", role: "Genjutser", element: "Acqua", gx: 9, gy: 3 }, { name: "Guardia del Corpo", role: "Taijutser", element: "Fulmine", gx: 10, gy: 5 }] }],
  A: [{ title: "Caccia al Traditore Jonin", biome: "forest", client: "Consiglio del Kage", difficultyStars: 4, rewardRyo: 450, rewardExp: 240, startLocation: "⚡ Valle dei Fulmini — Nukenin nascosto tra le rovine.", stages: [{ type: "skill_check", location: "🏛️ Rovine Sigillate", desc: "Sciogli la barriera d'ingresso.", stat: "nin", statLabel: "🔮 Ninjutsu", dc: 15, successText: "Entri indisturbato!", failText: "Scatta l'allarme!" }], combatLocation: "🏯 Arena delle Rovine", enemies: [{ name: "Nukenin Esperto", role: "Ibrido", element: "Fulmine", gx: 9, gy: 3 }, { name: "Assassino Ombra", role: "Ninjutser", element: "Fuoco", gx: 10, gy: 5 }] }],
  S: [{ title: "Minaccia dell'Organizzazione Segreta", biome: "forest", client: "Kage del Villaggio", difficultyStars: 5, rewardRyo: 950, rewardExp: 420, startLocation: "🔥 Santuario delle Nuvole — Un ninja leggendario minaccia il villaggio.", stages: [{ type: "skill_check", location: "⛩️ Portale del Santuario", desc: "Resisti all'aura opprimente di chakra.", stat: "cos", statLabel: "🛡️ Costituzione", dc: 16, successText: "Resti saldo!", failText: "La pressione ti affatica (-15 HP)!" }], combatLocation: "🏯 Cortile Supremo", enemies: [{ name: "Maestro Rinnegato", role: "Ibrido", element: "Fuoco", gx: 9, gy: 3 }, { name: "Custode Proibito", role: "Taijutser", element: "Terra", gx: 10, gy: 5 }] }]
};

const PROMOTION_EXAMS = {
  EXAM_CHUNIN: { title: "Esame di Promozione a Chunin", biome: "forest", client: "Commissione Chunin", difficultyStars: 3, rewardRyo: 200, rewardExp: 150, nextRank: "Chunin", startLocation: "🏟️ Arena Centrale — Supera la prova finale.", stages: [{ type: "skill_check", location: "📜 Prova Tattica", desc: "Analizza l'avversario.", stat: "mnd", statLabel: "🧠 Mente", dc: 12, successText: "Individui il punto debole (-15 HP al nemico)!", failText: "Inizia il duello!" }], combatLocation: "🏯 Arena Esami Chunin", enemies: [{ name: "Esaminatore Chunin", role: "Ibrido", element: "Vento", gx: 9, gy: 4 }] },
  EXAM_JONIN: { title: "Esame di Promozione a Jonin", biome: "forest", client: "Consiglio dei Jonin", difficultyStars: 4, rewardRyo: 450, rewardExp: 260, nextRank: "Jonin", startLocation: "⚔️ Campo Avanzato — Affronta due istruttori d'élite.", stages: [{ type: "skill_check", location: "🎯 Prova di Riflessi", desc: "Schiva la raffica iniziale.", stat: "agi", statLabel: "🥾 Agilità", dc: 14, successText: "Atterri in posizione perfetta!", failText: "Consumi energie (-15 HP)!" }], combatLocation: "🏯 Arena d'Élite Jonin", enemies: [{ name: "Capitano Jonin", role: "Ibrido", element: "Fulmine", gx: 9, gy: 3 }, { name: "Specialista ANBU", role: "Genjutser", element: "Acqua", gx: 10, gy: 5 }] },
  EXAM_KAGE: { title: "Prova Suprema per il Titolo di Kage", biome: "forest", client: "Consiglio Supremo", difficultyStars: 5, rewardRyo: 1000, rewardExp: 500, nextRank: "Kage", startLocation: "👑 Palazzo del Kage — Dimostra il tuo valore supremo.", stages: [{ type: "skill_check", location: "🔥 Volontà del Kage", desc: "Sostieni lo scontro di chakra.", stat: "nin", statLabel: "🔮 Ninjutsu", dc: 16, successText: "Il tuo chakra risplende!", failText: "Resti in piedi!" }], combatLocation: "🏯 Arena del Kage", enemies: [{ name: "Precedente Kage (Simulazione)", role: "Ibrido", element: "Fuoco", gx: 9, gy: 3 }, { name: "Guardia Imperiale", role: "Taijutser", element: "Terra", gx: 10, gy: 5 }] }
};

function buildScaledEnemy(template, lvl, count = 1) {
  const mult = count > 1 ? 0.78 : 1.0;
  const maxHp = Math.round((55 + lvl * 22) * mult);
  const maxChakra = 60 + lvl * 15;
  const baseStat = 5 + Math.floor(lvl * 0.75);
  const role = template.role || 'Ibrido';
  const el = template.element || 'Fuoco';
  const elJutsus = ELEMENT_JUTSUS.filter(j => j.reqElement === el && j.category === 'damage' && j.minLvl <= lvl + 2);
  const basicPool = BASIC_JUTSUS.filter(j => (j.category === 'damage' || j.category === 'debuff') && j.minLvl <= lvl + 2);
  const pool = [...elJutsus, ...basicPool].slice(0, 3);
  const wep = lvl >= 6 ? WEAPON_CATALOG[3] : WEAPON_CATALOG[0];

  return {
    name: template.name, role, element: el, gx: template.gx || 9, gy: template.gy || 4,
    hp: maxHp, maxHp, chakra: maxChakra, maxChakra,
    cos: baseStat, mnd: baseStat, agi: baseStat,
    tai: role === 'Taijutser' || role === 'Ibrido' ? baseStat + 2 : baseStat,
    nin: role === 'Ninjutser' || role === 'Ibrido' ? baseStat + 2 : baseStat,
    gen: role === 'Genjutser' ? baseStat + 2 : baseStat,
    atk: Math.round((8 + lvl * 2.6) * mult),
    defTai: 10 + Math.floor(lvl * 0.6), defNin: 10 + Math.floor(lvl * 0.6), defGen: 10 + Math.floor(lvl * 0.5),
    speed: 8 + Math.floor(lvl / 4) * 2, weapon: wep, jutsus: pool
  };
}

function pickRandomMissionData(rankKey, partyMaxLvl = 1) {
  if (ACADEMY_LESSONS[rankKey]) {
    const chosen = JSON.parse(JSON.stringify(ACADEMY_LESSONS[rankKey]));
    chosen.enemies = chosen.enemies.map(e => buildScaledEnemy(e, 1, 1));
    return chosen;
  }
  if (PROMOTION_EXAMS[rankKey]) {
    const chosen = JSON.parse(JSON.stringify(PROMOTION_EXAMS[rankKey]));
    chosen.enemies = chosen.enemies.map((e, idx, arr) => buildScaledEnemy(e, partyMaxLvl, arr.length));
    return chosen;
  }
  const list = MISSIONS_BY_RANK[rankKey] || MISSIONS_BY_RANK.D;
  const chosen = JSON.parse(JSON.stringify(list[Math.floor(Math.random() * list.length)]));
  chosen.enemies = chosen.enemies.map((e, idx, arr) => buildScaledEnemy(e, partyMaxLvl, arr.length));
  return chosen;
}

function rollDropStatBonuses(tier) {
  const keys = ['cos', 'mnd', 'agi', 'tai', 'nin', 'gen'];
  const k1 = keys[Math.floor(Math.random() * keys.length)];
  const bonuses = { [k1]: tier === 'Leggendaria' ? 2 : 1 };
  if (tier === 'Leggendaria') {
    const k2 = keys.filter(k => k !== k1)[Math.floor(Math.random() * (keys.length - 1))];
    bonuses[k2] = 1;
  }
  return bonuses;
}

function formatStatBonuses(bonuses) {
  if (!bonuses) return '';
  const names = { cos: 'Costituzione', mnd: 'Mente', agi: 'Agilità', tai: 'Taijutsu', nin: 'Ninjutsu', gen: 'Genjutsu' };
  return Object.keys(bonuses).map(k => `+${bonuses[k]} ${names[k] || k}`).join(', ');
}
