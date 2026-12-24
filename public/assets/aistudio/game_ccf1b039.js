let createStats = { cos: 5, mnd: 5, agi: 5, tai: 5, nin: 5, gen: 5 };
let pointsLeft = 10;
let clanConfirmed = false;
let player = null;

const MAX_LEVEL = 20;
const MAX_STAT_CAP = 20;
const RANK_LEVEL_VAL = { Genin: 1, Chunin: 2, Jonin: 3, Kage: 4 };

const EXP_TABLE = [
  0, 100, 130, 170, 220, 280, 350, 440, 550, 690,
  860, 1080, 1350, 1690, 2110, 2640, 3300, 4120, 5150, 6450, 0
];

function getStatMod(val) {
  return Math.floor(((val || 5) - 4) / 2);
}

function formatMod(mod) {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

function computeMaxHp(cos, lvl) {
  return 60 + (cos * 14) + ((lvl - 1) * 12);
}

function computeMaxChakra(mnd, lvl) {
  return 60 + (mnd * 12) + ((lvl - 1) * 12);
}

function getCatalogBase(catId) {
  return ARMOR_CATALOG.find(i => i.id === catId)
    || WEAPON_CATALOG.find(i => i.id === catId)
    || CONSUMABLE_CATALOG.find(i => i.id === catId)
    || null;
}

function makeGearInstance(catId, statBonuses = null) {
  const uid = 'g_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
  const isDropped = statBonuses && Object.keys(statBonuses).length > 0;
  return { uid, catId, dropped: Boolean(isDropped), statBonuses: isDropped ? statBonuses : {} };
}

function getEffectiveStats(p) {
  const base = p.stats || { cos: 5, mnd: 5, agi: 5, tai: 5, nin: 5, gen: 5 };
  const eff = { ...base };
  const gearList = [p.equipped?.armorObj, ...(p.equipped?.weaponObjs || new Array())].filter(Boolean);
  gearList.forEach(g => {
    if (g.statBonuses) {
      Object.keys(g.statBonuses).forEach(k => { eff[k] = (eff[k] || 5) + g.statBonuses[k]; });
    }
  });
  return eff;
}

function getMaxCarryWeight(p) {
  const eff = getEffectiveStats(p);
  return 10 + ((eff.cos || 5) * 3);
}

function computeCurrentWeight(p) {
  let total = 0;
  const hasArmorComp = (p.competences || new Array()).includes('comp_armor');
  if (p.equipped?.armorObj) {
    const a = getCatalogBase(p.equipped.armorObj.catId);
    if (a) total += Math.max(0.5, a.weight - (hasArmorComp ? 1.5 : 0));
  }
  (p.equipped?.weaponObjs || new Array()).forEach(wObj => {
    const w = getCatalogBase(wObj.catId);
    if (w) total += w.weight;
  });
  (p.gearBag || new Array()).forEach(gObj => {
    const b = getCatalogBase(gObj.catId);
    if (b) total += b.weight;
  });
  Object.keys(p.backpack || {}).forEach(id => {
    const qty = p.backpack[id] || 0;
    const item = CONSUMABLE_CATALOG.find(c => c.id === id);
    if (item && qty > 0) total += item.weight * qty;
  });
  return Math.round(total * 10) / 10;
}

function isProficientWithWeapon(p, wepBase) {
  if (!wepBase) return true;
  const comps = p.competences || new Array();
  if (['wep_tanto', 'wep_katana', 'wep_raijin'].includes(wepBase.id)) return comps.includes('comp_blades');
  if (['wep_kunai', 'wep_fuma'].includes(wepBase.id)) return comps.includes('comp_thrown');
  if (['wep_kubikiribocho', 'wep_samehada'].includes(wepBase.id)) return comps.includes('comp_heavy_blades');
  if (wepBase.id === 'wep_fan') return comps.includes('comp_fans');
  return false;
}

function getDerivedStats(p) {
  const eff = getEffectiveStats(p);
  const cos = eff.cos || 5, mnd = eff.mnd || 5, agi = eff.agi || 5;
  const tai = eff.tai || 5, nin = eff.nin || 5, gen = eff.gen || 5;

  const armorInst = p.equipped?.armorObj || makeGearInstance('outfit_base');
  const armorBase = ARMOR_CATALOG.find(i => i.id === armorInst.catId) || ARMOR_CATALOG[0];
  const hasArmorComp = (p.competences || new Array()).includes('comp_armor');
  const armorDefTaiBonus = (armorBase.defBonus || 0) + (hasArmorComp ? 1 : 0);
  const armorDefNinBonus = armorBase.defBonus || 0;

  const eqWeaponObjs = p.equipped?.weaponObjs || new Array();
  const eqWeapons = eqWeaponObjs.map(wObj => {
    const base = WEAPON_CATALOG.find(w => w.id === wObj.catId);
    return base ? { ...base, uid: wObj.uid, dropped: wObj.dropped, statBonuses: wObj.statBonuses } : null;
  }).filter(Boolean);

  const weaponDmgBonus = eqWeapons.reduce((sum, w) => sum + w.dmg, 0);
  const weaponHitBonus = eqWeapons.reduce((sum, w) => {
    const prof = isProficientWithWeapon(p, w) ? 2 : 0;
    const rareHit = (w.id === 'wep_raijin' && isProficientWithWeapon(p, w)) ? 1 : 0;
    return sum + prof + rareHit;
  }, 0);

  return {
    effStats: eff,
    speed: 8 + (getStatMod(agi) * 2) + (armorBase.speedBonus || 0),
    atkTai: getStatMod(tai) + Math.floor(getStatMod(agi) / 2) + weaponHitBonus,
    atkNin: getStatMod(nin) + Math.floor(getStatMod(mnd) / 2),
    atkGen: getStatMod(gen) + Math.floor(getStatMod(mnd) / 2),
    defTai: 10 + getStatMod(agi) + Math.floor(getStatMod(cos) / 2) + armorDefTaiBonus,
    defNin: 10 + getStatMod(agi) + Math.floor(getStatMod(mnd) / 2) + armorDefNinBonus,
    defGen: 10 + getStatMod(mnd) + Math.floor(getStatMod(gen) / 2),
    weaponDmgBonus,
    eqWeapons,
    armorBase,
    armorInst
  };
}

function updateClanOptions() {
  const village = document.getElementById('ninja-village')?.value || 'Foglia (Konoha)';
  const clanSel = document.getElementById('ninja-clan');
  if (!clanSel) return;
  const list = (typeof CLANS_BY_VILLAGE !== 'undefined' && CLANS_BY_VILLAGE[village]) || [{ id: 'none', name: 'Nessun Clan (Shinobi Comune)', bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } }];
  clanSel.innerHTML = list.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  if (typeof applyClanElementLock === 'function') applyClanElementLock();
  updateCreateStatsDisplay();
  updateLookPreview();
}

window.onload = () => {
  updateClanOptions();

  const saved = localStorage.getItem('shinobi_save');
  if (saved) {
    player = JSON.parse(saved);
    if (!player.rank) player.rank = 'Genin';
    if (!player.stats) player.stats = { cos: 5, mnd: 5, agi: 5, tai: 5, nin: 5, gen: 5 };
    if (!player.stats.cos) player.stats.cos = 5;
    if (!player.stats.mnd) player.stats.mnd = 5;
    if (!player.competences) player.competences = new Array();
    if (!player.gearBag) player.gearBag = new Array();
    if (!player.gearStorage) player.gearStorage = new Array();
    if (!player.equipped || !player.equipped.armorObj) {
      player.equipped = { armorObj: makeGearInstance('outfit_base'), weaponObjs: new Array() };
    }
    if ((player.equipped.weaponObjs || new Array()).length === 0 && (player.gearBag || new Array()).length === 0 && (player.gearStorage || new Array()).length === 0) {
      player.equipped.weaponObjs = [makeGearInstance('wep_kunai')];
    }
    if (!player.backpack) player.backpack = { smoke_bomb: 1, ninja_wire: 1 };
    if (!player.storage) player.storage = {};
    if (!player.jutsuLevels) player.jutsuLevels = { bunshin: 1 };

    const eff = getEffectiveStats(player);
    player.maxHp = computeMaxHp(eff.cos, player.level);
    player.maxChakra = computeMaxChakra(eff.mnd, player.level);
    player.hp = Math.min(player.hp, player.maxHp);
    player.chakra = Math.min(player.chakra, player.maxChakra);
    showGame();
  }
  const apiKey = localStorage.getItem('shinobi_gemini_key');
  if (apiKey) {
    document.getElementById('gemini-key').value = apiKey;
    document.getElementById('ai-status').innerText = "Modalità IA attiva.";
  }
};

function getVillageBadgeHtml(village) {
  return `${getIcon(village, 26)} <span>${village}</span>`;
}

function getClanBadgeHtml(clanId, clanName) {
  return `${getIcon(clanId || 'none', 26)} <span>${clanName || 'Nessun Clan'}</span>`;
}

function getElementBadgeHtml(elStr) {
  return `${getIcon(elStr || '', 26)} <span>${elStr || ''}</span>`;
}

function getCurrentClanObj() {
  const village = document.getElementById('ninja-village')?.value || 'Foglia (Konoha)';
  const clanId = document.getElementById('ninja-clan')?.value || 'none';
  const list = (typeof CLANS_BY_VILLAGE !== 'undefined' && CLANS_BY_VILLAGE[village]) || new Array();
  return list.find(c => c.id === clanId) || { id: 'none', name: 'Nessun Clan', bonus: {} };
}

function toggleClanLock() {
  const vSel = document.getElementById('ninja-village');
  const cSel = document.getElementById('ninja-clan');
  const btn = document.getElementById('btn-confirm-clan');
  const status = document.getElementById('clan-lock-status');

  if (!clanConfirmed) {
    const clan = getCurrentClanObj();
    const b = clan.bonus || {};
    ['cos', 'mnd', 'agi', 'tai', 'nin', 'gen'].forEach(st => {
      createStats[st] = 5 + (b[st] || 0);
    });
    pointsLeft = 10;
    clanConfirmed = true;
    if (vSel) vSel.disabled = true;
    if (cSel) cSel.disabled = true;
    if (btn) btn.innerText = '🔄 Cambia Villaggio / Clan (Azzera Punti)';
    if (status) status.innerText = `✅ Stirpe confermata (${clan.name})! Bonus applicati: ora puoi distribuire i 10 punti.`;
  } else {
    ['cos', 'mnd', 'agi', 'tai', 'nin', 'gen'].forEach(st => { createStats[st] = 5; });
    pointsLeft = 10;
    clanConfirmed = false;
    if (vSel) vSel.disabled = false;
    if (cSel) cSel.disabled = false;
    if (btn) btn.innerText = '✅ Conferma Stirpe & Sblocca Punti';
    if (status) status.innerText = '1️⃣ Scegli Villaggio e Clan, poi conferma per applicare i bonus stirpe e sbloccare i punti.';
  }
  updateCreateStatsDisplay();
}

function updateCreateStatsDisplay() {
  const clan = getCurrentClanObj();
  const b = clan.bonus || {};
  const labels = new Array();
  if (b.cos) labels.push(`+${b.cos} Costituzione`);
  if (b.mnd) labels.push(`+${b.mnd} Mente`);
  if (b.agi) labels.push(`+${b.agi} Agilità`);
  if (b.tai) labels.push(`+${b.tai} Taijutsu`);
  if (b.nin) labels.push(`+${b.nin} Ninjutsu`);
  if (b.gen) labels.push(`+${b.gen} Genjutsu`);

  const villageSel = document.getElementById('ninja-village');
  let vPreview = document.getElementById('village-badge-preview');
  if (!vPreview && villageSel) {
    vPreview = document.createElement('div');
    vPreview.id = 'village-badge-preview';
    vPreview.style.cssText = 'display:flex; align-items:center; gap:6px; font-size:0.8rem; font-weight:bold; color:#fde047; margin:-4px 0 8px;';
    villageSel.insertAdjacentElement('afterend', vPreview);
  }
  if (vPreview && villageSel) vPreview.innerHTML = getVillageBadgeHtml(villageSel.value);

  let previewEl = document.getElementById('clan-bonus-preview');
  const clanSelect = document.getElementById('ninja-clan');
  if (!previewEl && clanSelect) {
    previewEl = document.createElement('div');
    previewEl.id = 'clan-bonus-preview';
    previewEl.style.cssText = 'display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:0.8rem; font-weight:bold; color:#fde047; margin:2px 0 8px;';
    clanSelect.insertAdjacentElement('afterend', previewEl);
  }
  if (previewEl) {
    const bonusTxt = labels.length > 0 ? ` • Bonus: ${labels.join(', ')}` : '';
    previewEl.innerHTML = `${getClanBadgeHtml(clan.id, clan.name)}<span>${bonusTxt}</span>`;
  }

  const elSel = document.getElementById('ninja-element');
  let elPreview = document.getElementById('element-kanji-preview');
  if (!elPreview && elSel) {
    elPreview = document.createElement('div');
    elPreview.id = 'element-kanji-preview';
    elPreview.style.cssText = 'display:flex; align-items:center; gap:6px; font-size:0.8rem; font-weight:bold; color:#fde047; margin:-4px 0 8px;';
    elSel.insertAdjacentElement('afterend', elPreview);
  }
  if (elPreview && elSel) elPreview.innerHTML = getElementBadgeHtml(elSel.value);

  document.getElementById('points-left').innerText = pointsLeft;

  const tot = {};
  ['cos', 'mnd', 'agi', 'tai', 'nin', 'gen'].forEach(st => {
    const val = clanConfirmed ? createStats[st] : (5 + (b[st] || 0));
    tot[st] = val;
    const modStr = formatMod(getStatMod(val));
    const el = document.getElementById('create-' + st);
    if (el) {
      const clanTag = (!clanConfirmed && b[st]) ? ` <small style="color:#6b1d1d;">(5 base + ${b[st]} Clan)</small>` : '';
      el.innerHTML = `<strong>${val}</strong>${clanTag} <span style="background:#323741; color:#fde047; padding:2px 7px; border-radius:4px; font-size:0.8rem; margin-left:4px;">Modificatore: ${modStr}</span>`;
    }

    const minusBtn = document.querySelector(`button[onclick="adjustCreateStat('${st}', -1)"]`);
    const plusBtn = document.querySelector(`button[onclick="adjustCreateStat('${st}', 1)"]`);
    const minAllowed = 5 + (b[st] || 0);

    if (minusBtn) minusBtn.disabled = !clanConfirmed || val <= minAllowed;
    if (plusBtn) {
      const nextCost = getStatUpgradeCost(val);
      plusBtn.innerText = val >= 16 ? 'MASSIMO' : `+1 (costo: ${nextCost} ${nextCost === 1 ? 'punto' : 'punti'})`;
      plusBtn.disabled = !clanConfirmed || val >= 16 || pointsLeft < nextCost;
    }
  });

  const hp = computeMaxHp(tot.cos, 1);
  const ch = computeMaxChakra(tot.mnd, 1);
  const spd = 8 + (getStatMod(tot.agi) * 2);
  const maxW = 10 + (tot.cos * 3);

  const atkTai = getStatMod(tot.tai) + Math.floor(getStatMod(tot.agi) / 2);
  const atkNin = getStatMod(tot.nin) + Math.floor(getStatMod(tot.mnd) / 2);
  const atkGen = getStatMod(tot.gen) + Math.floor(getStatMod(tot.mnd) / 2);

  const defTai = 10 + getStatMod(tot.agi) + Math.floor(getStatMod(tot.cos) / 2);
  const defNin = 10 + getStatMod(tot.agi) + Math.floor(getStatMod(tot.mnd) / 2);
  const defGen = 10 + getStatMod(tot.mnd) + Math.floor(getStatMod(tot.gen) / 2);

  let derivedPreview = document.getElementById('create-derived-preview');
  const genRow = document.getElementById('create-gen')?.closest('.stat-row');
  if (!derivedPreview && genRow) {
    derivedPreview = document.createElement('div');
    derivedPreview.id = 'create-derived-preview';
    derivedPreview.style.cssText = 'background:rgba(0,0,0,0.06); padding:10px 12px; border-radius:8px; margin-top:12px; font-size:0.9rem; line-height:1.6;';
    genRow.insertAdjacentElement('afterend', derivedPreview);
  }
  if (derivedPreview) {
    derivedPreview.innerHTML = `
      <strong>📊 Valori del Tuo Ninja in Tempo Reale (Sistema d20):</strong><br>
      ❤️ Vita Massima: <strong>${hp} HP</strong> <em>(Costituzione)</em> &nbsp;|&nbsp;
      🔵 Chakra Massimo: <strong>${ch}</strong> <em>(Mente)</em> &nbsp;|&nbsp;
      🎒 Peso Massimo: <strong>${maxW} kg</strong> <em>(Costituzione)</em><br>
      💨 Velocità: <strong>${spd} metri/turno (${Math.floor(spd / 2)} caselle)</strong> <em>(Agilità)</em><br>
      ⚔️ Bonus Tiro per Colpire: Taijutsu <strong>${formatMod(atkTai)}</strong> | Ninjutsu <strong>${formatMod(atkNin)}</strong> | Genjutsu <strong>${formatMod(atkGen)}</strong><br>
      🛡️ Classe Difesa: Taijutsu <strong>${defTai}</strong> | Ninjutsu <strong>${defNin}</strong> | Genjutsu <strong>${defGen}</strong>
    `;
  }
}

function getHeadbandFile(village) {
  const map = {
    "Foglia (Konoha)": "Copricapo Foglia.png",
    "Sabbia (Suna)": "Copricapo Sabbia.png",
    "Nebbia (Kiri)": "Copricapo Nebbia.png",
    "Nuvola (Kumo)": "Copricapo Nuvola.png",
    "Roccia (Iwa)": "Copricapo Roccia.png",
    "Pioggia (Ame)": "Copricapo Pioggia.png",
    "Suono (Oto)": "Copricapo Suono.png",
    "Cascata (Taki)": "Copricapo Cascata.png",
    "Erba (Kusa)": "Copricapo Erba.png"
  };
  return map[village] || "Copricapo Foglia.png";
}

function hexToCssFilter(hex) {
  if (!hex || hex === 'original' || !hex.startsWith('#')) return 'none';
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const deg = Math.round(h);
  const sat = s < 0.15 ? 15 : Math.round(90 + s * 140);
  const bri = Math.round(55 + l * 105);
  return `hue-rotate(${deg}deg) saturate(${sat}%) brightness(${bri}%)`;
}

function enableCustomHairColor() {
  const mode = document.getElementById('hair-color-mode');
  if (mode) mode.value = 'custom';
  updateLookPreview();
}

function resetHairColor() {
  const mode = document.getElementById('hair-color-mode');
  if (mode) mode.value = 'original';
  updateLookPreview();
}

function getSelectedLook() {
  const mode = document.getElementById('hair-color-mode')?.value || 'original';
  const hex = document.getElementById('hair-color')?.value || '#c92a2a';
  return {
    hairStyle: document.getElementById('hair-style')?.value || 'Acconciatura A',
    hairColor: mode === 'custom' ? hex : 'original',
    outfitStyle: document.getElementById('outfit-style')?.value || 'Stile A'
  };
}

function renderHairLayerHtml(hairFile, hairColor, extraStyle = '') {
  const safeFile = (!hairFile || hairFile === 'Senza capelli') ? 'Acconciatura A' : hairFile;
  const src = `Img/${safeFile}.png`;
  const filterCss = hexToCssFilter(hairColor);
  return `<img src="${src}" alt="Capelli" style="z-index:2; filter:${filterCss}; ${extraStyle}">`;
}

function updateLookPreview() {
  const look = getSelectedLook();
  const village = document.getElementById('ninja-village')?.value || 'Foglia (Konoha)';
  const stage = document.querySelector('#create-screen .paper-doll');
  if (!stage) return;
  stage.style.cssText = 'position:relative; width:100%; height:100%;';
  stage.innerHTML = `<img src="Img/${look.outfitStyle}.png" alt="Stile" style="position:absolute; inset:0; width:100%; height:100%; object-fit:contain; object-position:top center; z-index:1;">${renderHairLayerHtml(look.hairStyle, look.hairColor, 'position:absolute; inset:0; width:100%; height:100%; object-fit:contain; object-position:top center;')}<img src="Img/${getHeadbandFile(village)}" alt="Coprifronte" style="position:absolute; inset:0; width:100%; height:100%; object-fit:contain; object-position:top center; z-index:3;">`;
}

function adjustCreateStat(stat, delta) {
  if (!clanConfirmed) return alert("Conferma prima Villaggio e Clan cliccando su 'Conferma Stirpe & Sblocca Punti'!");
  const clan = getCurrentClanObj();
  const clanBonus = (clan.bonus && clan.bonus[stat]) || 0;
  const minAllowed = 5 + clanBonus;
  const curVal = createStats[stat];

  if (delta > 0) {
    if (curVal >= 16) return alert("In creazione puoi portare una caratteristica massimo a 16!");
    const cost = getStatUpgradeCost(curVal);
    if (pointsLeft < cost) return alert(`Servono ${cost} punti per portare questa caratteristica a ${curVal + 1}!`);
    createStats[stat] += 1;
    pointsLeft -= cost;
  } else if (delta < 0) {
    if (curVal <= minAllowed) return;
    const refund = getStatUpgradeCost(curVal - 1);
    createStats[stat] -= 1;
    pointsLeft += refund;
  }
  updateCreateStatsDisplay();
}

function startGame() {
  const name = document.getElementById('ninja-name').value.trim();
  if (!name) return alert("Inserisci un nome per il tuo Ninja!");
  if (!clanConfirmed) return alert("Conferma prima Villaggio e Clan cliccando su 'Conferma Stirpe & Sblocca Punti'!");

  const village = document.getElementById('ninja-village').value;
  const clanId = document.getElementById('ninja-clan')?.value || 'none';
  const clanObj = getCurrentClanObj();

  const finalStats = { ...createStats };
  const maxHp = computeMaxHp(finalStats.cos, 1);
  const maxChakra = computeMaxChakra(finalStats.mnd, 1);

  player = {
    name,
    village,
    clanId,
    clanName: clanObj.name,
    element: document.getElementById('ninja-element').value,
    look: getSelectedLook(),
    rank: 'Genin',
    level: 1, exp: 0, nextExp: EXP_TABLE[1], ryo: 100,
    hp: maxHp,
    maxHp: maxHp,
    chakra: maxChakra,
    maxChakra: maxChakra,
    freePoints: pointsLeft,
    academyProgress: 0,
    stats: finalStats,
    jutsus: ['bunshin'],
    jutsuLevels: { bunshin: 1 },
    competences: new Array(),
    equipped: { armorObj: makeGearInstance('outfit_base'), weaponObjs: [makeGearInstance('wep_kunai')] },
    gearBag: new Array(),
    gearStorage: new Array(),
    backpack: { smoke_bomb: 1, ninja_wire: 1 },
    storage: {}
  };
  savePlayer();
  showGame();
}

function savePlayer() {
  const eff = getEffectiveStats(player);
  player.maxHp = computeMaxHp(eff.cos, player.level);
  player.maxChakra = computeMaxChakra(eff.mnd, player.level);
  player.hp = Math.min(player.hp, player.maxHp);
  player.chakra = Math.min(player.chakra, player.maxChakra);
  localStorage.setItem('shinobi_save', JSON.stringify(player));
  updateHUD();
}

function gainExp(amount) {
  if (player.level >= MAX_LEVEL) {
    player.exp = 0;
    savePlayer();
    return false;
  }
  player.exp += amount;
  let leveledUp = false;
  while (player.exp >= player.nextExp && player.level < MAX_LEVEL) {
    player.exp -= player.nextExp;
    player.level++;
    player.freePoints += 4;
    const eff = getEffectiveStats(player);
    player.maxHp = computeMaxHp(eff.cos, player.level);
    player.maxChakra = computeMaxChakra(eff.mnd, player.level);
    player.hp = player.maxHp;
    player.chakra = player.maxChakra;
    player.nextExp = EXP_TABLE[player.level] || 0;
    leveledUp = true;
  }
  if (player.level >= MAX_LEVEL) player.exp = 0;
  savePlayer();
  if (leveledUp) openVillageBuilding('training');
  return leveledUp;
}

function getStatUpgradeCost(val) {
  if (val >= 15) return 3;
  if (val >= 10) return 2;
  return 1;
}

function showGame() {
  document.getElementById('create-screen').classList.add('hidden');
  document.getElementById('game-screen').classList.remove('hidden');
  backToVillageMap();
  updateHUD();
  renderJutsuShop();
  renderArmory();
  renderInventoryPanel();
}

function getVillageMapFile(village) {
  const map = {
    "Foglia (Konoha)": "villaggio_konoha.png",
    "Sabbia (Suna)": "villaggio_suna.png",
    "Nebbia (Kiri)": "villaggio_kiri.png",
    "Nuvola (Kumo)": "villaggio_kumo.png",
    "Roccia (Iwa)": "villaggio_iwa.png",
    "Pioggia (Ame)": "villaggio_ame.png",
    "Suono (Oto)": "villaggio_oto.png",
    "Cascata (Taki)": "villaggio_taki.png",
    "Erba (Kusa)": "villaggio_kusa.png"
  };
  return map[village] || "villaggio_konoha.png";
}

function renderPortrait() {
  const look = player.look || { hairStyle: 'Acconciatura A', hairColor: 'original', outfitStyle: 'Stile A' };
  const headband = getHeadbandFile(player.village);
  const box = document.getElementById('ninja-portrait');
  if (!box) return;
  box.style.backgroundImage = '';
  box.innerHTML = `<div class="paper-doll"><img src="Img/${look.outfitStyle || 'Stile A'}.png" alt="Outfit" style="z-index:1; object-position:top center;">${renderHairLayerHtml(look.hairStyle || 'Acconciatura A', look.hairColor, 'object-position:top center;')}<img src="Img/${headband}" alt="Coprifronte" style="z-index:3; object-position:top center;"></div>`;
}

function updateHUD() {
  if (!player.rank) player.rank = 'Genin';
  const der = getDerivedStats(player);
  const eff = der.effStats;
  const curW = computeCurrentWeight(player);
  const maxW = getMaxCarryWeight(player);
  const isMaxLvl = player.level >= MAX_LEVEL;

  document.getElementById('hud-name').innerText = player.name;
  document.getElementById('hud-rank').innerText = isMaxLvl ? `${player.rank} • Livello 20 (MASSIMO)` : `${player.rank} • Livello ${player.level}/20`;
  if (document.getElementById('hud-village')) document.getElementById('hud-village').innerHTML = getVillageBadgeHtml(player.village);
  if (document.getElementById('hud-clan')) document.getElementById('hud-clan').innerHTML = getClanBadgeHtml(player.clanId || 'none', player.clanName || 'Nessun Clan');
  if (document.getElementById('hud-element')) document.getElementById('hud-element').innerHTML = getElementBadgeHtml(player.element);

  document.getElementById('hud-ryo').innerText = player.ryo;
  if (document.getElementById('orb-exp-text')) {
    document.getElementById('orb-exp-text').innerText = isMaxLvl ? 'LIVELLO MASSIMO (20)' : `${player.exp} / ${player.nextExp}`;
  }

  document.getElementById('orb-hp-text').innerText = `${player.hp}/${player.maxHp}`;
  document.getElementById('orb-chakra-text').innerText = `${player.chakra}/${player.maxChakra}`;
  if (document.getElementById('hud-weight')) document.getElementById('hud-weight').innerText = `${curW} / ${maxW} kg`;

  const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / player.maxHp) * 100)));
  const chPct = Math.max(0, Math.min(100, Math.round((player.chakra / player.maxChakra) * 100)));
  const expPct = isMaxLvl ? 100 : Math.max(0, Math.min(100, Math.round((player.exp / Math.max(1, player.nextExp)) * 100)));

  if (document.getElementById('bar-hp-fill')) document.getElementById('bar-hp-fill').style.width = hpPct + '%';
  if (document.getElementById('bar-chakra-fill')) document.getElementById('bar-chakra-fill').style.width = chPct + '%';
  if (document.getElementById('bar-exp-fill')) document.getElementById('bar-exp-fill').style.width = expPct + '%';

  const wepNames = der.eqWeapons.length > 0 ? der.eqWeapons.map(w => w.name).join(' + ') : 'Mani Nude';
  document.getElementById('hud-equip').innerText = `${der.armorBase.name} | ${wepNames}`;

  document.getElementById('free-points').innerText = player.freePoints;
  if (document.getElementById('free-points-badge')) document.getElementById('free-points-badge').innerText = player.freePoints;
  if (document.getElementById('map-village-title')) document.getElementById('map-village-title').innerText = player.village;
  const mapImg = document.getElementById('village-map-img');
  if (mapImg) mapImg.src = 'Img/' + getVillageMapFile(player.village);

  ['cos', 'mnd', 'agi', 'tai', 'nin', 'gen'].forEach(st => {
    const baseVal = player.stats[st] || 5;
    const effVal = eff[st] || baseVal;
    const bonusDiff = effVal - baseVal;
    const modStr = formatMod(getStatMod(effVal));
    const span = document.getElementById('stat-' + st);
    if (span) {
      const statTxt = bonusDiff > 0 ? `${baseVal} <small style="color:#b45309;">(+${bonusDiff} Equipaggiamento = ${effVal})</small>` : `${baseVal}`;
      span.innerHTML = `<strong>${statTxt}</strong> <span style="background:#323741; color:#fde047; padding:2px 7px; border-radius:4px; font-size:0.8rem; margin-left:4px;">Modificatore: ${modStr}</span>`;
    }
    const btn = document.querySelector(`button[onclick="upgradeStat('${st}')"]`);
    if (btn) {
      if (baseVal >= MAX_STAT_CAP) {
        btn.innerText = 'MASSIMO (20)';
        btn.disabled = true;
      } else {
        const c = getStatUpgradeCost(baseVal);
        btn.innerText = `+1 (costo: ${c} ${c === 1 ? 'punto' : 'punti'})`;
        btn.disabled = false;
      }
    }
  });

  let derivedBox = document.getElementById('derived-stats-box');
  const trainTab = document.getElementById('tab-training');
  if (!derivedBox && trainTab) {
    derivedBox = document.createElement('div');
    derivedBox.id = 'derived-stats-box';
    derivedBox.style.cssText = 'background:rgba(0,0,0,0.06); padding:10px; border-radius:8px; margin-top:12px; font-size:0.9rem;';
    trainTab.insertBefore(derivedBox, trainTab.querySelector('hr'));
  }
  if (derivedBox) {
    derivedBox.innerHTML = `
      <strong>📊 Valori di Combattimento Calcolati (Sistema d20):</strong><br>
      💨 Velocità: <strong>${der.speed} metri/turno (${Math.floor(der.speed / 2)} caselle)</strong> &nbsp;|&nbsp; 🎒 Peso Massimo: <strong>${maxW} chilogrammi</strong><br>
      ⚔️ Bonus Tiro per Colpire: Taijutsu <strong>${formatMod(der.atkTai)}</strong> | Ninjutsu <strong>${formatMod(der.atkNin)}</strong> | Genjutsu <strong>${formatMod(der.atkGen)}</strong><br>
      🛡️ Classe Difesa: Taijutsu <strong>${der.defTai}</strong> | Ninjutsu <strong>${der.defNin}</strong> | Genjutsu <strong>${der.defGen}</strong>
    `;
  }

  renderPortrait();
  if (typeof refreshActionMenus === 'function') refreshActionMenus();
  if (typeof refreshMissionButtons === 'function') refreshMissionButtons();
}

function openVillageBuilding(tabId) {
  document.getElementById('village-map-view')?.classList.add('hidden');
  document.getElementById('building-panel-wrapper')?.classList.remove('hidden');
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  document.getElementById('tab-' + tabId)?.classList.remove('hidden');
  if (tabId === 'inventory') renderInventoryPanel();
  if (tabId === 'armory') renderArmory();
  if (tabId === 'academy') renderJutsuShop();
}

function backToVillageMap() {
  document.getElementById('building-panel-wrapper')?.classList.add('hidden');
  document.getElementById('village-map-view')?.classList.remove('hidden');
}

function switchTab(tabId, btn) {
  openVillageBuilding(tabId);
}

function upgradeStat(stat) {
  const cur = player.stats[stat] || 5;
  if (cur >= MAX_STAT_CAP) return alert("Hai raggiunto il massimo naturale di 20 in questa caratteristica!");
  const cost = getStatUpgradeCost(cur);
  if (player.freePoints < cost) {
    return alert(`Servono ${cost} punti per aumentare questa caratteristica (è già a ${cur})!`);
  }
  player.stats[stat] = cur + 1;
  player.freePoints -= cost;
  savePlayer();
}

function getJutsuStatReq(j) {
  if (j.reqStat && j.reqStatVal) return { stat: j.reqStat, val: j.reqStatVal };
  const lvl = j.minLvl || 1;
  if (lvl <= 2) return null;
  let val = 7;
  if (lvl >= 11) val = 13;
  else if (lvl >= 8) val = 11;
  else if (lvl >= 5) val = 9;

  let stat = j.type || 'nin';
  if (j.id && j.id.startsWith('iryo_')) stat = 'mnd';
  if (!['cos', 'mnd', 'agi', 'tai', 'nin', 'gen'].includes(stat)) stat = 'nin';
  return { stat, val };
}

function getStatDisplayName(st) {
  const names = { cos: 'Costituzione', mnd: 'Mente', agi: 'Agilità', tai: 'Taijutsu', nin: 'Ninjutsu', gen: 'Genjutsu' };
  return names[st] || st;
}

let activeAcademyCategory = null;
let selectedTreeJutsuId = null;

function setAcademyCategory(catId) {
  activeAcademyCategory = catId;
  selectedTreeJutsuId = null;
  renderJutsuShop();
}

function selectTreeJutsu(jId) {
  selectedTreeJutsuId = jId;
  renderJutsuShop();
}

function renderJutsuShop() {
  const container = document.getElementById('jutsu-list');
  const academyCard = document.getElementById('tab-academy');
  if (!container || !academyCard) return;

  const step = player.academyProgress || 0;
  let lessonBanner = document.getElementById('academy-lessons-banner');
  if (!lessonBanner) {
    lessonBanner = document.createElement('div');
    lessonBanner.id = 'academy-lessons-banner';
    lessonBanner.style.cssText = 'background:rgba(21,128,61,0.12); border:2px solid #15803d; padding:10px 12px; border-radius:8px; margin-bottom:12px;';
    academyCard.insertBefore(lessonBanner, academyCard.querySelector('h3').nextSibling);
  }

  const lessonsInfo = [
    { step: 1, key: 'ACADEMY_1', title: 'Lezione 1: Sostituzione (Reazione) & Trasformazione', reward: 'Sostituzione (Kawarimi) + Trasformazione (Henge)' },
    { step: 2, key: 'ACADEMY_2', title: "Lezione 2: Controllo Chakra & Lancio", reward: "Camminata sull'Acqua + Competenza Lancio (+2 Tiro)" },
    { step: 3, key: 'ACADEMY_3', title: 'Lezione 3: Esame Finale & Liberazione', reward: 'Liberazione (Kai) + 1 Punto Caratteristica' }
  ];
  const nextLesson = lessonsInfo.find(l => l.step === step + 1);
  if (nextLesson) {
    lessonBanner.innerHTML = `
      <strong>🎓 Addestramento Accademia (${step}/3 completate)</strong><br>
      <span style="font-size:0.9rem;">Prossima lezione gratuita: <strong>${nextLesson.title}</strong> → Ricompensa: <em>${nextLesson.reward}</em></span><br>
      <button type="button" onclick="startAcademyLesson('${nextLesson.key}')" style="margin-top:6px; background:#15803d; padding:6px 12px;">
        🏫 Inizia Lezione Pratica (Gratuita)
      </button>
    `;
  } else {
    lessonBanner.innerHTML = `<strong>🎓 Diploma dell'Accademia Conseguito (3/3)!</strong> <small>Hai appreso gratuitamente tutte le tecniche fondamentali.</small>`;
  }

  const available = getAvailableJutsusForPlayer(player).sort((a, b) => (a.minLvl || 1) - (b.minLvl || 1));
  const elStr = player.element || '';
  const elKanjiMap = {
    Fuoco: 'Fuoco (Katon)',
    Acqua: 'Acqua (Suiton)',
    Vento: 'Vento (Fūton)',
    Terra: 'Terra (Doton)',
    Fulmine: 'Fulmine (Raiton)'
  };
  const unlockedElements = ['Fuoco', 'Acqua', 'Vento', 'Terra', 'Fulmine'].filter(el => elStr.includes(el));

  const categories = new Array();
  if (player.clanId && player.clanId !== 'none') {
    categories.push({ id: 'clan', iconKey: player.clanId, label: player.clanName });
  }
  unlockedElements.forEach(el => {
    categories.push({ id: 'el_' + el, iconKey: el, label: elKanjiMap[el] });
  });
  categories.push({ id: 'nin_pure', iconKey: null, label: 'Ninjutsu & Evocazioni' });
  categories.push({ id: 'tai', iconKey: null, label: 'Taijutsu' });
  categories.push({ id: 'gen', iconKey: null, label: 'Genjutsu' });
  categories.push({ id: 'iryo', iconKey: null, label: 'Arti Mediche' });
  categories.push({ id: 'comp', iconKey: null, label: 'Competenze' });

  if (!activeAcademyCategory || !categories.some(c => c.id === activeAcademyCategory)) {
    activeAcademyCategory = categories[0].id;
  }
  const activeCat = activeAcademyCategory;

  let filterWrap = document.getElementById('academy-filters-wrap');
  if (!filterWrap) {
    filterWrap = document.createElement('div');
    filterWrap.id = 'academy-filters-wrap';
    filterWrap.style.cssText = 'margin-bottom:12px;';
    academyCard.insertBefore(filterWrap, container);
  }

  const catButtonsHtml = categories.map(cat => {
    const isSel = cat.id === activeCat;
    const bgStyle = isSel
      ? 'background:linear-gradient(180deg, #8c2d19 0%, #5c1a0c 100%); border:2px solid #fde047; color:#fde047; transform:translateY(-1px);'
      : 'background:#2b231a; border:1.5px solid #5c4028; color:#f3efe6; opacity:0.88;';
    const iconHtml = cat.iconKey ? getIcon(cat.iconKey, 22) : '';
    return `<button type="button" onclick="setAcademyCategory('${cat.id}')" style="display:inline-flex; align-items:center; gap:6px; padding:6px 10px; border-radius:8px; font-size:0.82rem; font-weight:bold; cursor:pointer; ${bgStyle}">${iconHtml}<span>${cat.label}</span></button>`;
  }).join('');

  const prevType = document.getElementById('academy-type-filter')?.value || 'all';
  filterWrap.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
      ${catButtonsHtml}
    </div>
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
      <label style="font-size:0.82rem; font-weight:bold;">Evidenzia Ruolo sull'Albero:</label>
      <select id="academy-type-filter" onchange="renderJutsuShop()" style="margin-bottom:0; max-width:360px;" ${activeCat === 'comp' ? 'disabled' : ''}>
        <option value="all" ${prevType === 'all' ? 'selected' : ''}>🌳 Tutte le Tecniche dell'Albero</option>
        <option value="damage" ${prevType === 'damage' ? 'selected' : ''}>⚔️ Azione: Tecniche Offensive</option>
        <option value="reaction" ${prevType === 'reaction' ? 'selected' : ''}>🔄 Reazione: Tecniche Difensive</option>
        <option value="debuff" ${prevType === 'debuff' ? 'selected' : ''}>⛓️ Azione: Tecniche di Controllo</option>
        <option value="support" ${prevType === 'support' ? 'selected' : ''}>⚡ Azione Bonus: Supporto & Potenziamento</option>
        <option value="utility" ${prevType === 'utility' ? 'selected' : ''}>🧭 Esplorazione: Prove d20 Fuori Arena</option>
      </select>
    </div>
  `;

  const typeSel = document.getElementById('academy-type-filter');
  const highlightType = typeSel ? typeSel.value : 'all';
  container.innerHTML = '';

  if (activeCat === 'comp') {
    COMPETENCE_CATALOG.sort((a, b) => a.minLvl - b.minLvl).forEach(c => {
      const owned = (player.competences || new Array()).includes(c.id);
      const locked = player.level < c.minLvl;
      let btn = '';
      if (owned) btn = `<strong style="color:green;">✅ Acquisita</strong>`;
      else if (locked) btn = `<span style="color:#7a1212; font-weight:bold;">🔒 Livello ${c.minLvl}</span>`;
      else btn = `<button onclick="buyCompetence('${c.id}')">Impara (${c.costRyo} Ryo)</button>`;

      const div = document.createElement('div');
      div.className = 'stat-row';
      div.innerHTML = `<div><strong>${c.name}</strong> <small>[Livello Minimo ${c.minLvl}]</small><br><small>${c.desc}</small></div><div>${btn}</div>`;
      container.appendChild(div);
    });
    return;
  }

  const catItems = available.filter(j => {
    if (activeCat === 'clan') return Boolean(j.reqClan);
    if (activeCat.startsWith('el_')) return j.reqElement === activeCat.replace('el_', '');
    if (activeCat === 'iryo') return j.id.startsWith('iryo_');
    if (activeCat === 'nin_pure') return !j.reqClan && !j.reqElement && j.type === 'nin' && !j.id.startsWith('iryo_');
    if (activeCat === 'tai') return !j.reqClan && !j.reqElement && j.type === 'tai' && !j.id.startsWith('iryo_');
    if (activeCat === 'gen') return !j.reqClan && !j.reqElement && (j.type === 'gen' || j.type === 'agi');
    return true;
  });

  if (catItems.length === 0) {
    container.innerHTML = '<p style="font-size:0.9rem;">Nessuna tecnica disponibile in questo ramo.</p>';
    return;
  }

  if (!selectedTreeJutsuId || !catItems.some(x => x.id === selectedTreeJutsuId)) {
    selectedTreeJutsuId = catItems[0].id;
  }

  const childrenMap = {};
  const roots = new Array();
  catItems.forEach(j => {
    if (j.reqJutsu && catItems.some(p => p.id === j.reqJutsu)) {
      if (!childrenMap[j.reqJutsu]) childrenMap[j.reqJutsu] = new Array();
      childrenMap[j.reqJutsu].push(j);
    } else {
      roots.push(j);
    }
  });

  const nodesPos = {};
  const edges = new Array();
  let nextLeafCol = 0;

  function layoutBranch(node, depth) {
    const kids = (childrenMap[node.id] || new Array()).sort((a, b) => (a.minLvl || 1) - (b.minLvl || 1));
    if (kids.length === 0) {
      nodesPos[node.id] = { j: node, col: nextLeafCol, depth };
      nextLeafCol++;
    } else {
      kids.forEach(k => {
        layoutBranch(k, depth + 1);
        edges.push({ from: node.id, to: k.id });
      });
      const firstCol = nodesPos[kids[0].id].col;
      const lastCol = nodesPos[kids[kids.length - 1].id].col;
      nodesPos[node.id] = { j: node, col: (firstCol + lastCol) / 2, depth };
    }
  }

  roots.forEach(r => layoutBranch(r, 0));

  const maxDepth = Math.max(...Object.values(nodesPos).map(n => n.depth), 0);
  const totalCols = Math.max(nextLeafCol, 1);
  const colW = 186;
  const rowH = 128;
  const canvasW = Math.max(460, totalCols * colW + 40);
  const canvasH = (maxDepth + 1) * rowH + 36;

  const roleLabels = {
    damage:   { icon: '⚔️', text: 'Azione: Offensiva', bg: '#7f1d1d' },
    reaction: { icon: '🔄', text: 'Reazione: Difensiva', bg: '#0f766e' },
    debuff:   { icon: '⛓️', text: 'Azione: Controllo', bg: '#4c1d95' },
    support:  { icon: '⚡', text: 'Azione Bonus: Supporto & Potenziamento', bg: '#92400e' },
    utility:  { icon: '🧭', text: 'Esplorazione (Prove d20)', bg: '#0369a1' }
  };

  function getRoleObj(j) {
    if (j.utility) return roleLabels.utility;
    const c = j.category || 'damage';
    if (c === 'reaction' || c === 'shield') return roleLabels.reaction;
    if (c === 'debuff') return roleLabels.debuff;
    if (c === 'heal' || c === 'buff' || c === 'toggle') return roleLabels.support;
    return roleLabels.damage;
  }

  const effStats = getEffectiveStats(player);

  const svgLines = edges.map(e => {
    const p1 = nodesPos[e.from];
    const p2 = nodesPos[e.to];
    const x1 = 20 + p1.col * colW + colW / 2;
    const y1 = 18 + p1.depth * rowH + 46;
    const x2 = 20 + p2.col * colW + colW / 2;
    const y2 = 18 + p2.depth * rowH + 46;
    const parentOwned = player.jutsus.includes(e.from);
    const strokeCol = parentOwned ? '#facc15' : '#6b7280';
    const dash = parentOwned ? '' : 'stroke-dasharray="6,5"';
    return `<path d="M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}" fill="none" stroke="${strokeCol}" stroke-width="3.5" ${dash} />`;
  }).join('');

  const nodesHtml = Object.values(nodesPos).map(({ j, col, depth }) => {
    const owned = player.jutsus.includes(j.id);
    const info = getJutsuStats(j, player);
    const cat = j.category || 'damage';
    const role = getRoleObj(j);
    const statReq = getJutsuStatReq(j);
    const missingStat = statReq && (effStats[statReq.stat] || 5) < statReq.val;
    const missingLvl = player.level < (j.minLvl || 1);
    const missingReq = j.reqJutsu && !player.jutsus.includes(j.reqJutsu);
    const locked = missingLvl || missingStat || missingReq;
    const isSelected = j.id === selectedTreeJutsuId;

    const normRoleKey = j.utility ? 'utility' : ((cat === 'reaction' || cat === 'shield') ? 'reaction' : (cat === 'debuff' ? 'debuff' : ((cat === 'heal' || cat === 'buff' || cat === 'toggle') ? 'support' : 'damage')));
    const matchesFilter = highlightType === 'all' || normRoleKey === highlightType;

    const x = 20 + col * colW + (colW - 172) / 2;
    const y = 18 + depth * rowH;

    let borderCol = '#78716c';
    let bgCol = '#292524';
    let statusTag = `🔒 Liv. ${j.minLvl}`;
    if (owned) {
      borderCol = '#4ade80';
      bgCol = '#14532d';
      statusTag = `✅ Liv. ${info.mastery}/5`;
    } else if (!locked) {
      borderCol = '#facc15';
      bgCol = '#3b2f1e';
      statusTag = `🔓 ${j.costRyo} Ryo`;
    }
    if (isSelected) borderCol = '#38bdf8';

    const iconKey = j.reqElement || j.reqClan || null;
    const iconBadge = iconKey ? getIcon(iconKey, 20) : `<span style="font-size:0.9rem;">${role.icon}</span>`;

    return `
      <div onclick="selectTreeJutsu('${j.id}')" style="position:absolute; left:${x}px; top:${y}px; width:172px; padding:7px; border-radius:10px; background:${bgCol}; border:${isSelected ? '3px' : '2px'} solid ${borderCol}; color:#f3efe6; text-align:center; cursor:pointer; box-shadow:0 4px 10px rgba(0,0,0,0.45); opacity:${matchesFilter ? '1' : '0.32'}; transition:0.15s; z-index:2;">
        <div style="display:flex; align-items:center; justify-content:space-between; font-size:0.7rem; margin-bottom:4px;">
          <span style="background:${role.bg}; padding:1px 5px; border-radius:4px;">${role.icon} Liv.${j.minLvl}</span>
          <span style="color:${owned ? '#86efac' : (!locked ? '#fde047' : '#fca5a5')}; font-weight:bold;">${statusTag}</span>
        </div>
        <div style="display:flex; align-items:center; justify-content:center; gap:5px; margin:2px 0;">
          ${iconBadge}
          <strong style="font-size:0.76rem; line-height:1.2; word-break:break-word;">${j.name}</strong>
        </div>
      </div>
    `;
  }).join('');

  const selJ = catItems.find(x => x.id === selectedTreeJutsuId) || catItems[0];
  const sOwned = player.jutsus.includes(selJ.id);
  const sInfo = getJutsuStats(selJ, player);
  const sCat = selJ.category || 'damage';
  const sRole = getRoleObj(selJ);
  const sStatReq = getJutsuStatReq(selJ);
  const sMissingStat = sStatReq && (effStats[sStatReq.stat] || 5) < sStatReq.val;
  const sMissingLvl = player.level < (selJ.minLvl || 1);
  const sMissingReq = selJ.reqJutsu && !player.jutsus.includes(selJ.reqJutsu);
  const sReqName = sMissingReq ? (available.find(x => x.id === selJ.reqJutsu)?.name || selJ.reqJutsu) : '';
  const sLocked = sMissingLvl || sMissingStat || sMissingReq;
  const sUpgCost = Math.round((selJ.costRyo * 0.6 + 50) * sInfo.mastery);

  const recapLines = new Array();
  if (selJ.utility) {
    recapLines.push(`🧭 <strong>Effetto Esplorazione (Fuori Combattimento):</strong> ${selJ.formulaText}`);
  } else if (sCat === 'damage') {
    recapLines.push(`💥 <strong>Danno Attuale (Grado ${sInfo.mastery}/5):</strong> ${sInfo.minDmg} – ${sInfo.maxDmg} HP <em>(${selJ.formulaText})</em>`);
  } else if (sCat === 'heal') {
    const healMultMastery = sInfo.mastery >= 5 ? 1.40 : (sInfo.mastery >= 3 ? 1.20 : 1.0);
    const healAmt = Math.round(((selJ.baseHeal || 20) + (effStats.mnd || 5) * (selJ.healMult || 2.0)) * healMultMastery);
    recapLines.push(`💚 <strong>Cura Attuale (Grado ${sInfo.mastery}/5):</strong> +${healAmt} HP${selJ.cleanse ? ' + Purifica Status Negativi' : ''}`);
  }
  if (!selJ.utility && ['buff', 'shield', 'toggle', 'reaction'].includes(sCat)) {
    const curBonusTxt = selJ.bonusVal ? ` (Attuale: +${sInfo.finalBonusVal} per ${sInfo.finalDuration} round)` : '';
    recapLines.push(`✨ <strong>Effetto Positivo:</strong> ${selJ.formulaText}${curBonusTxt}`);
  }
  const activeStatusId = selJ.statusId || selJ.statusChance;
  if (activeStatusId && STATUS_CATALOG[activeStatusId]) {
    const stObj = STATUS_CATALOG[activeStatusId];
    const dotTxt = activeStatusId === 'burned' ? ` • ${sInfo.finalDotDmg} danni/t` : '';
    recapLines.push(`⛓️ <strong>Malus Inflitto (${stObj.icon} ${stObj.name} • Potenza ${sInfo.finalPotency}${dotTxt} • ${sInfo.finalDuration} round):</strong> ${stObj.desc}`);
  }
  if (selJ.extraStatusId && STATUS_CATALOG[selJ.extraStatusId]) {
    const exObj = STATUS_CATALOG[selJ.extraStatusId];
    recapLines.push(`🎯 <strong>Secondo Malus (${exObj.icon} ${exObj.name} • -${sInfo.finalPotency} Difese):</strong> ${exObj.desc}`);
  }

  const isDmgOrHeal = (sCat === 'damage' || sCat === 'heal');
  const masterySteps = [
    { lv: 1, text: 'Apprendimento Base' },
    { lv: 2, text: 'Chakra -3 CP' },
    { lv: 3, text: isDmgOrHeal ? '+20% Danno/Cura' : '+1 Round Durata' },
    { lv: 4, text: '+4m Portata & -2 CP' },
    { lv: 5, text: isDmgOrHeal ? 'MAESTRO: +40% Danno & -1 Ricarica' : 'MAESTRO: +1 Potenza & -1 Ricarica' }
  ];
  const masteryTrackHtml = selJ.utility ? '' : `
    <div style="margin-top:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.14);">
      <div style="font-size:0.78rem; color:#fde047; font-weight:bold; margin-bottom:4px;">📈 Progressione Maestria Tecnica (Liv. 1 → 5):</div>
      <div style="display:flex; flex-wrap:wrap; gap:4px;">
        ${masterySteps.map(st => {
          const unlocked = sOwned && sInfo.mastery >= st.lv;
          const isNext = sOwned && (sInfo.mastery + 1) === st.lv;
          const stBg = unlocked ? '#14532d' : (isNext ? '#3b2f1e' : 'rgba(0,0,0,0.35)');
          const stBorder = unlocked ? '#4ade80' : (isNext ? '#facc15' : '#57534e');
          return `<span style="font-size:0.73rem; padding:3px 7px; border-radius:5px; background:${stBg}; border:1px solid ${stBorder}; color:${unlocked ? '#bbf7d0' : (isNext ? '#fde047' : '#a8a29e')};"><strong>Liv.${st.lv}:</strong> ${st.text}</span>`;
        }).join('')}
      </div>
    </div>
  `;

  let sActionBtn = '';
  if (sLocked) {
    const reasons = new Array();
    if (sMissingLvl) reasons.push(`Livello ${selJ.minLvl}`);
    if (sMissingStat) reasons.push(`${getStatDisplayName(sStatReq.stat)} ${sStatReq.val}`);
    if (sMissingReq) reasons.push(`Tecnica: ${sReqName}`);
    sActionBtn = `<div style="color:#fca5a5; font-size:0.84rem; font-weight:bold; margin-top:8px;">🔒 Prerequisiti mancanti: ${reasons.join(' • ')}</div>`;
  } else if (!sOwned) {
    sActionBtn = `<button onclick="buyJutsu('${selJ.id}')" style="width:100%; margin-top:8px; padding:9px;">✨ Impara Tecnica (${selJ.costRyo} Ryo)</button>`;
  } else if (selJ.utility) {
    sActionBtn = `<div style="color:#86efac; font-weight:bold; margin-top:8px;">✅ Tecnica di Esplorazione Appresa</div>`;
  } else if (sInfo.mastery < 5) {
    const nextStepText = masterySteps[sInfo.mastery]?.text || '';
    sActionBtn = `<button class="secondary" onclick="upgradeJutsu('${selJ.id}', ${sUpgCost})" style="width:100%; margin-top:8px; padding:9px;">⬆️ Potenzia a Liv. ${sInfo.mastery + 1}/5 (${sUpgCost} Ryo) → <em>${nextStepText}</em></button>`;
  } else {
    sActionBtn = `<div style="color:#fde047; font-weight:bold; margin-top:8px;">⭐ TECNICA PORTATA AL MASSIMO (Livello 5)</div>`;
  }

  const selIconKey = selJ.reqElement || selJ.reqClan || null;
  const selIconHtml = selIconKey ? getIcon(selIconKey, 26) : '';

  container.innerHTML = `
    <div style="background:#1c1917; border:2px solid #5c4028; border-radius:10px; padding:8px; overflow-x:auto; margin-bottom:10px;">
      <div style="font-size:0.75rem; color:#d6d3d1; margin-bottom:4px;">🌳 <strong>Albero delle Tecniche</strong> — Clicca su un nodo per vedere descrizione, progressione e impararla:</div>
      <div style="position:relative; width:${canvasW}px; height:${canvasH}px; margin:0 auto;">
        <svg width="${canvasW}" height="${canvasH}" style="position:absolute; inset:0; z-index:1;">${svgLines}</svg>
        ${nodesHtml}
      </div>
    </div>

    <div style="background:#2b231a; color:#f3efe6; border:2px solid #eab308; border-radius:10px; padding:12px;">
      <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
        ${selIconHtml}
        <span style="background:${sRole.bg}; color:#fff; font-size:0.76rem; padding:3px 8px; border-radius:4px; font-weight:bold;">${sRole.icon} ${sRole.text}</span>
        <strong style="font-size:1.05rem; color:#fde047;">${selJ.name}</strong>
        <small style="color:#d6d3d1;">[Livello ${selJ.minLvl}${sStatReq ? ' • ' + getStatDisplayName(sStatReq.stat) + ' ' + sStatReq.val : ''}]</small>
      </div>
      <p style="margin:4px 0 8px; font-size:0.9rem; color:#e7e5e4; font-style:italic; line-height:1.4;">${selJ.desc}</p>
      <div style="background:rgba(0,0,0,0.32); border-left:3px solid #eab308; padding:8px 10px; border-radius:6px; font-size:0.84rem; line-height:1.6;">
        ${recapLines.join('<br>')}<br>
        🔵 <strong>Costo:</strong> ${sInfo.finalChakra} Chakra${selJ.upkeepChakra ? ' (+' + selJ.upkeepChakra + '/turno)' : ''} &nbsp;•&nbsp;
        ⏳ <strong>Ricarica:</strong> ${sInfo.finalCd} round &nbsp;•&nbsp;
        📏 <strong>Portata:</strong> ${sInfo.finalRange} &nbsp;•&nbsp;
        🎯 <strong>Bersagli:</strong> ${selJ.targets}
        ${masteryTrackHtml}
      </div>
      ${sActionBtn}
    </div>
  `;
}

function startAcademyLesson(lessonKey) {
  openVillageBuilding('missions');
  if (typeof startPbCMission === 'function') startPbCMission(lessonKey);
}

function buyCompetence(id) {
  const c = COMPETENCE_CATALOG.find(x => x.id === id);
  if (!c) return;
  if (player.level < c.minLvl) return alert(`Devi raggiungere il Livello ${c.minLvl}!`);
  if (player.ryo < c.costRyo) return alert("Ryo insufficienti!");
  if (!player.competences) player.competences = new Array();
  if (player.competences.includes(id)) return;
  player.ryo -= c.costRyo;
  player.competences.push(id);
  savePlayer();
  renderJutsuShop();
}

function buyJutsu(id) {
  const available = getAvailableJutsusForPlayer(player);
  const j = available.find(item => item.id === id);
  if (!j) return;
  if (player.level < j.minLvl) return alert(`Devi raggiungere il Livello ${j.minLvl}!`);
  const statReq = getJutsuStatReq(j);
  const effStats = getEffectiveStats(player);
  if (statReq && (effStats[statReq.stat] || 5) < statReq.val) {
    return alert(`Caratteristica insufficiente! Serve ${getStatDisplayName(statReq.stat)} almeno a ${statReq.val}.`);
  }
  if (j.reqJutsu && !player.jutsus.includes(j.reqJutsu)) {
    const reqName = available.find(x => x.id === j.reqJutsu)?.name || j.reqJutsu;
    return alert(`Devi prima imparare: ${reqName}!`);
  }
  if (player.ryo < j.costRyo) return alert("Ryo insufficienti!");
  player.ryo -= j.costRyo;
  player.jutsus.push(id);
  if (!player.jutsuLevels) player.jutsuLevels = {};
  player.jutsuLevels[id] = 1;
  savePlayer();
  renderJutsuShop();
}

function upgradeJutsu(id, cost) {
  if (player.ryo < cost) return alert("Ryo insufficienti per allenare questa tecnica!");
  if (!player.jutsuLevels) player.jutsuLevels = {};
  const cur = player.jutsuLevels[id] || 1;
  if (cur >= 5) return;
  player.ryo -= cost;
  player.jutsuLevels[id] = cur + 1;
  savePlayer();
  renderJutsuShop();
}

function canUnlockGear(item) {
  const curRank = RANK_LEVEL_VAL[player.rank || 'Genin'] || 1;
  const reqRank = RANK_LEVEL_VAL[item.reqRank || 'Genin'] || 1;
  return player.level >= (item.minLvl || 1) && curRank >= reqRank;
}

function renderArmory() {
  const container = document.getElementById('shop-list');
  const armoryCard = document.getElementById('tab-armory');
  if (!container || !armoryCard) return;

  let filterSel = document.getElementById('armory-filter');
  if (!filterSel) {
    filterSel = document.createElement('select');
    filterSel.id = 'armory-filter';
    filterSel.style.marginBottom = '12px';
    filterSel.innerHTML = `<option value="armor">🥋 Armature & Vesti Ninja (Standard)</option><option value="weapon">🗡️ Armi (1 Mano, 2 Mani, Lancio, Versatili)</option><option value="consumable">🎒 Consumabili Tattici</option>`;
    filterSel.onchange = () => renderArmory();
    armoryCard.insertBefore(filterSel, container);
  }

  const cat = filterSel.value;
  container.innerHTML = '';

  if (cat === 'armor') {
    ARMOR_CATALOG.forEach(item => {
      if (item.cost === 0) return;
      const unlocked = canUnlockGear(item);
      const btnHtml = unlocked
        ? `<button onclick="buyGear('${item.id}')">${item.cost} Ryo</button>`
        : `<span style="color:#7a1212; font-size:0.8rem; font-weight:bold;">🔒 Richiede:<br>${item.reqRank} (Livello ${item.minLvl})</span>`;
      const div = document.createElement('div');
      div.className = 'stat-row';
      div.innerHTML = `<div style="padding-right:10px;"><strong>${item.name}</strong> <small>[${item.rarity} • ${item.weight} chilogrammi]</small><br><small>${item.desc}</small><br><small style="color:#5c452d;">✨ Effetto: <strong>${item.effect}</strong></small></div><div style="text-align:right; min-width:120px;">${btnHtml}</div>`;
      container.appendChild(div);
    });
  } else if (cat === 'weapon') {
    WEAPON_CATALOG.forEach(w => {
      const unlocked = canUnlockGear(w);
      const btnHtml = unlocked
        ? `<button onclick="buyGear('${w.id}')">${w.cost} Ryo</button>`
        : `<span style="color:#7a1212; font-size:0.8rem; font-weight:bold;">🔒 Richiede:<br>${w.reqRank} (Livello ${w.minLvl})</span>`;
      const div = document.createElement('div');
      div.className = 'stat-row';
      div.innerHTML = `<div style="padding-right:10px;"><strong>${w.name}</strong> <small>[${w.rarity} • ${w.hands} Mano/i • ${w.weight} chilogrammi]</small><br><small>💥 Danno: <strong>+${w.dmg}</strong> | 📏 ${w.rangeText}</small><br><small style="color:#5c452d;">✨ Effetto: <strong>${w.effect}</strong></small></div><div style="text-align:right; min-width:120px;">${btnHtml}</div>`;
      container.appendChild(div);
    });
  } else {
    CONSUMABLE_CATALOG.forEach(c => {
      const div = document.createElement('div');
      div.className = 'stat-row';
      div.innerHTML = `<div><strong>${c.name}</strong> <small>[${c.weight} chilogrammi]</small><br><small>${c.desc}</small></div><div><button onclick="buyGear('${c.id}')">${c.cost} Ryo</button></div>`;
      container.appendChild(div);
    });
  }
}

function buyGear(id) {
  const item = getCatalogBase(id);
  if (!item) return;
  if (!canUnlockGear(item)) return alert(`Requisiti non soddisfatti! Serve ${item.reqRank} Livello ${item.minLvl}.`);
  if (player.ryo < item.cost) return alert("Ryo insufficienti!");

  player.ryo -= item.cost;
  const curW = computeCurrentWeight(player);
  const maxW = getMaxCarryWeight(player);
  const isConsumable = Boolean(CONSUMABLE_CATALOG.find(c => c.id === id));

  if (isConsumable) {
    if (curW + item.weight <= maxW) {
      player.backpack[id] = (player.backpack[id] || 0) + 1;
      alert(`${item.name} acquistato e messo nello Zaino!`);
    } else {
      player.storage[id] = (player.storage[id] || 0) + 1;
      alert(`Zaino pieno! ${item.name} inviato al Deposito del Villaggio.`);
    }
  } else {
    const inst = makeGearInstance(id, null);
    if (curW + item.weight <= maxW) {
      player.gearBag.push(inst);
      alert(`${item.name} acquistato e messo nello Zaino!`);
    } else {
      player.gearStorage.push(inst);
      alert(`Zaino pieno! ${item.name} inviato al Deposito del Villaggio.`);
    }
  }
  savePlayer();
  renderInventoryPanel();
}

function equipGearInstance(uid) {
  const bag = player.gearBag || new Array();
  const idx = bag.findIndex(g => g.uid === uid);
  if (idx === -1) return;
  const inst = bag[idx];
  const base = getCatalogBase(inst.catId);
  if (!base) return;

  if (ARMOR_CATALOG.find(a => a.id === inst.catId)) {
    const oldArmor = player.equipped.armorObj;
    bag.splice(idx, 1);
    if (oldArmor) bag.push(oldArmor);
    player.equipped.armorObj = inst;
    savePlayer();
    return renderInventoryPanel();
  }

  if (WEAPON_CATALOG.find(w => w.id === inst.catId)) {
    const weps = player.equipped.weaponObjs || new Array();
    const usedHands = weps.reduce((sum, wObj) => sum + (getCatalogBase(wObj.catId)?.hands || 1), 0);
    if (usedHands + base.hands > 2) {
      return alert(`Mani occupate (${usedHands}/2)! Riponi prima un'arma equipaggiata.`);
    }
    bag.splice(idx, 1);
    weps.push(inst);
    savePlayer();
    renderInventoryPanel();
  }
}

function unequipWeaponIdx(idx) {
  const wObj = player.equipped.weaponObjs[idx];
  if (!wObj) return;
  player.equipped.weaponObjs.splice(idx, 1);
  player.gearBag.push(wObj);
  savePlayer();
  renderInventoryPanel();
}

function moveGearToStorage(uid) {
  const bag = player.gearBag || new Array();
  const idx = bag.findIndex(g => g.uid === uid);
  if (idx === -1) return;
  const [inst] = bag.splice(idx, 1);
  player.gearStorage.push(inst);
  savePlayer();
  renderInventoryPanel();
}

function moveGearToBag(uid) {
  const st = player.gearStorage || new Array();
  const idx = st.findIndex(g => g.uid === uid);
  if (idx === -1) return;
  const inst = st[idx];
  const base = getCatalogBase(inst.catId);
  const curW = computeCurrentWeight(player);
  const maxW = getMaxCarryWeight(player);
  if (curW + base.weight > maxW) return alert(`Troppo pesante! Limite Zaino: ${maxW} chilogrammi.`);
  st.splice(idx, 1);
  player.gearBag.push(inst);
  savePlayer();
  renderInventoryPanel();
}

function moveConsToStorage(id) {
  if (!player.backpack[id] || player.backpack[id] <= 0) return;
  player.backpack[id]--;
  if (player.backpack[id] <= 0) delete player.backpack[id];
  player.storage[id] = (player.storage[id] || 0) + 1;
  savePlayer();
  renderInventoryPanel();
}

function moveConsToBag(id) {
  if (!player.storage[id] || player.storage[id] <= 0) return;
  const item = CONSUMABLE_CATALOG.find(c => c.id === id);
  const curW = computeCurrentWeight(player);
  const maxW = getMaxCarryWeight(player);
  if (curW + item.weight > maxW) return alert(`Troppo pesante! Limite Zaino: ${maxW} chilogrammi.`);
  player.storage[id]--;
  if (player.storage[id] <= 0) delete player.storage[id];
  player.backpack[id] = (player.backpack[id] || 0) + 1;
  savePlayer();
  renderInventoryPanel();
}

function renderInventoryPanel() {
  const box = document.getElementById('inventory-panel');
  if (!box || !player) return;

  const der = getDerivedStats(player);
  const curW = computeCurrentWeight(player);
  const maxW = getMaxCarryWeight(player);
  const usedHands = der.eqWeapons.reduce((s, w) => s + w.hands, 0);

  const armorDropTxt = der.armorInst?.dropped ? ` <strong style="color:#b45309;">[BOTTINO: ${formatStatBonuses(der.armorInst.statBonuses)}]</strong>` : '';

  const eqWepHtml = der.eqWeapons.length === 0
    ? '<small>Nessuna arma equipaggiata (Mani Nude)</small>'
    : der.eqWeapons.map((w, i) => {
        const dropTag = w.dropped ? ` <strong style="color:#b45309;">[BOTTINO: ${formatStatBonuses(w.statBonuses)}]</strong>` : '';
        return `<div class="stat-row" style="margin-bottom:4px;"><div><strong>🗡️ ${w.name}</strong> (${w.hands} Mano/i • Danno +${w.dmg} • ${w.weight} chilogrammi)${dropTag}<br><small>${w.effect}</small></div><button class="secondary" onclick="unequipWeaponIdx(${i})">Metti nello Zaino</button></div>`;
      }).join('');

  const gearBagHtml = (player.gearBag || new Array()).map(g => {
    const b = getCatalogBase(g.catId);
    const dropTag = g.dropped ? ` <strong style="color:#b45309;">[BOTTINO: ${formatStatBonuses(g.statBonuses)}]</strong>` : '';
    return `<div class="stat-row"><div><strong>${b.name}</strong> <small>(${b.weight} chilogrammi)</small>${dropTag}<br><small>${b.effect}</small></div><div><button onclick="equipGearInstance('${g.uid}')">Equipaggia</button> <button class="secondary" onclick="moveGearToStorage('${g.uid}')">→ Deposito</button></div></div>`;
  }).join('');

  const consBagHtml = Object.keys(player.backpack || {}).filter(k => player.backpack[k] > 0).map(k => {
    const c = CONSUMABLE_CATALOG.find(x => x.id === k);
    const qty = player.backpack[k];
    return `<div class="stat-row"><div><strong>${c.name}</strong> x${qty} <small>(${c.weight * qty} chilogrammi totali)</small><br><small>${c.desc}</small></div><div><button class="secondary" onclick="moveConsToStorage('${k}')">→ Deposito</button></div></div>`;
  }).join('');

  const gearStHtml = (player.gearStorage || new Array()).map(g => {
    const b = getCatalogBase(g.catId);
    const dropTag = g.dropped ? ` <strong style="color:#b45309;">[BOTTINO: ${formatStatBonuses(g.statBonuses)}]</strong>` : '';
    return `<div class="stat-row"><div><strong>${b.name}</strong> <small>(${b.weight} chilogrammi)</small>${dropTag}<br><small>${b.effect}</small></div><div><button onclick="moveGearToBag('${g.uid}')">← Prendi nello Zaino</button></div></div>`;
  }).join('');

  const consStHtml = Object.keys(player.storage || {}).filter(k => player.storage[k] > 0).map(k => {
    const c = CONSUMABLE_CATALOG.find(x => x.id === k);
    const qty = player.storage[k];
    return `<div class="stat-row"><div><strong>${c.name}</strong> x${qty} <small>(${c.weight} chilogrammi ciascuno)</small><br><small>${c.desc}</small></div><div><button onclick="moveConsToBag('${k}')">← Prendi nello Zaino</button></div></div>`;
  }).join('');

  box.innerHTML = `<div style="background:rgba(0,0,0,0.07); padding:10px; border-radius:8px; margin-bottom:12px;"><strong>⚖️ Carico Trasportato: ${curW} / ${maxW} chilogrammi</strong><br><strong>🛡️ Armatura Indossata:</strong> ${der.armorBase.name} (${der.armorBase.weight} chilogrammi • ${der.armorBase.effect})${armorDropTxt}<br><strong>✋ Mani Occupate: ${usedHands} / 2</strong><div style="margin-top:6px;">${eqWepHtml}</div></div><h4>🎒 Contenuto dello Zaino</h4>${gearBagHtml || consBagHtml ? gearBagHtml + consBagHtml : '<p style="font-size:0.85rem;">Zaino vuoto.</p>'}<h4 style="margin-top:16px;">🏛️ Deposito del Villaggio</h4>${gearStHtml || consStHtml ? gearStHtml + consStHtml : '<p style="font-size:0.85rem;">Deposito vuoto.</p>'}`;
}

function restAtVillage() {
  if (player.hp >= player.maxHp && player.chakra >= player.maxChakra) {
    return alert("Sei già al massimo di Punti Vita e Chakra!");
  }
  if (player.ryo >= 20) {
    player.ryo -= 20;
    player.hp = player.maxHp;
    player.chakra = player.maxChakra;
    savePlayer();
    alert("🍜 Ramen mangiato al Chiosco (-20 Ryo)! Punti Vita e Chakra al massimo.");
  } else {
    player.hp = player.maxHp;
    player.chakra = player.maxChakra;
    savePlayer();
    alert("🏥 Non avevi abbastanza Ryo per il Ramen, quindi l'Ospedale del Villaggio ti ha curato gratuitamente! Punti Vita e Chakra ripristinati al 100%.");
  }
}

function saveApiKey() {
  const key = document.getElementById('gemini-key').value.trim();
  if (!key) return;
  localStorage.setItem('shinobi_gemini_key', key);
  document.getElementById('ai-status').innerText = "Chiave salvata! Le missioni useranno l'IA.";
}

function clearApiKey() {
  localStorage.removeItem('shinobi_gemini_key');
  document.getElementById('gemini-key').value = '';
  document.getElementById('ai-status').innerText = "Chiave rimossa. Modalità offline attiva.";
}

function resetCharacter() {
  if (confirm("Vuoi davvero eliminare il tuo ninja?")) {
    localStorage.removeItem('shinobi_save');
    location.reload();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    updateClanOptions();
    updateLookPreview();
  });
} else {
  updateClanOptions();
  updateLookPreview();
}
