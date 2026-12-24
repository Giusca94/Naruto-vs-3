let peer = null, isHost = true, hostConn = null;
let clientConns = new Array(), partyMembers = new Array();
let myCooldowns = {}, plannedMove = null, selectedTargetId = null;
let selectedBonusAction = 'none', selectedMainAction = 'none', selectedItemAction = 'none';
let dofusTacticalMode = false;

const GRID_COLS = 14, GRID_ROWS = 10, CELL_METERS = 2;
const RANK_ORDER = { Genin: 1, Chunin: 2, Jonin: 3, Kage: 4 };

let pbcState = {
  active: false, phase: 'stage', round: 1,
  turnOrder: new Array(), turnIndex: 0, pendingReaction: null,
  stageIndex: 0, dialogueTurns: 0, rank: 'D', nextRank: null, missionData: null,
  playerPos: { x: 3, y: 4 }, obstacles: new Array(), enemies: new Array(),
  effects: new Array(), concentration: null, maintenance: null,
  thrownKunai: new Array(), playerKunaiAmmo: null, logs: new Array()
};

function buildMySummary() {
  const der = getDerivedStats(player);
  return {
    id: peer ? peer.id : 'local', name: player.name, rank: player.rank || 'Genin',
    level: player.level, village: player.village, clanName: player.clanName || 'Nessun Clan',
    element: player.element, hp: player.hp, maxHp: player.maxHp,
    chakra: player.chakra, maxChakra: player.maxChakra, stats: player.stats, derived: der,
    jutsus: player.jutsus || new Array(), jutsuLevels: player.jutsuLevels || {},
    competences: player.competences || new Array(),
    backpack: player.backpack || {}, equipped: player.equipped || {}
  };
}

function initSoloParty() {
  if (!player) return;
  partyMembers = [buildMySummary()];
  renderPartyBar();
  refreshActionMenus();
  refreshMissionButtons();
}

function getGridDistanceMeters(posA, posB) {
  return Math.max(2, Math.max(Math.abs(posA.x - posB.x), Math.abs(posA.y - posB.y)) * CELL_METERS);
}

function getEffectiveRangeMeters(rawRangeStr, isBlinded = false) {
  if (!rawRangeStr || rawRangeStr.includes('Personale')) return 0;
  const match = rawRangeStr.match(/(\d+)m/);
  let m = match ? parseInt(match.at(1), 10) : 2;
  return (isBlinded && m > 4) ? 4 : m;
}

function getLiveCombatStats(side = 'player', enemyObj = null) {
  const effs = (pbcState.effects || new Array()).filter(e => e.target === side && (!enemyObj || !e.targetId || e.targetId === enemyObj.id));
  const isImmobile = effs.some(e => e.statusId === 'immobilized');
  const isSlowed = effs.some(e => e.statusId === 'slowed');
  const isParalyzed = effs.some(e => e.statusId === 'paralyzed');
  const isBlinded = effs.some(e => e.statusId === 'blinded');
  const isBurned = effs.some(e => e.statusId === 'burned');
  let hitBonus = 0, speedBonus = 0, defAllBonus = 0, defTaiBonus = 0, defNinBonus = 0, defGenBonus = 0;

  effs.forEach(e => {
    const pot = e.potency || 2;
    if (e.stat === 'hit') hitBonus += pot;
    if (e.stat === 'speedAndHit') { hitBonus += pot; speedBonus += pot; }
    if (e.stat === 'defAll') defAllBonus += pot;
    if (e.stat === 'defTai') defTaiBonus += pot;
    if (e.stat === 'byakugo') { hitBonus += pot; defAllBonus += pot; }
    if (e.statusId === 'paralyzed') { hitBonus -= pot; speedBonus -= 4; }
    if (e.statusId === 'blinded') hitBonus -= pot;
    if (e.statusId === 'slowed') defTaiBonus -= pot;
    if (e.statusId === 'exposed') defAllBonus -= pot;
  });

  if (side === 'player' && player) {
    const der = getDerivedStats(player), eff = der.effStats;
    if (selectedBonusAction === 'flash_step') speedBonus += 6;
    let speed = isImmobile ? 0 : Math.max(2, der.speed + speedBonus);
    if (!isImmobile && isSlowed) speed = Math.max(2, Math.floor(speed / 2));
    if (document.getElementById('dash-mode-check')?.checked && !isImmobile) speed *= 2;
    return {
      speed, atkTai: der.atkTai + hitBonus, atkNin: der.atkNin + hitBonus, atkGen: der.atkGen + hitBonus,
      defTai: Math.max(6, der.defTai + defAllBonus + defTaiBonus),
      defNin: Math.max(6, der.defNin + defAllBonus + defNinBonus),
      defGen: Math.max(6, der.defGen + defAllBonus + defGenBonus),
      dcNin: 10 + getStatMod(eff.nin), dcGen: 10 + getStatMod(eff.gen), dcTai: 10 + getStatMod(eff.tai),
      saveCos: getStatMod(eff.cos) - (isBurned ? 1 : 0), saveMnd: getStatMod(eff.mnd),
      isImmobile, isParalyzed, isBlinded, isSlowed, isBurned
    };
  } else if (enemyObj) {
    const mod = (v) => Math.floor(((v || 5) - 4) / 2);
    let speed = isImmobile ? 0 : Math.max(2, (enemyObj.speed || 8) + speedBonus);
    if (!isImmobile && isSlowed) speed = Math.max(2, Math.floor(speed / 2));
    return {
      speed,
      atkTai: mod(enemyObj.tai) + Math.floor(mod(enemyObj.agi) / 2) + hitBonus,
      atkNin: mod(enemyObj.nin) + Math.floor(mod(enemyObj.mnd) / 2) + hitBonus,
      atkGen: mod(enemyObj.gen) + Math.floor(mod(enemyObj.mnd) / 2) + hitBonus,
      defTai: Math.max(6, (enemyObj.defTai || 10) + defAllBonus + defTaiBonus),
      defNin: Math.max(6, (enemyObj.defNin || 10) + defAllBonus + defNinBonus),
      defGen: Math.max(6, (enemyObj.defGen || 10) + defAllBonus + defGenBonus),
      dcNin: 10 + mod(enemyObj.nin), dcGen: 10 + mod(enemyObj.gen), dcTai: 10 + mod(enemyObj.tai),
      saveCos: mod(enemyObj.cos) - (isBurned ? 1 : 0), saveMnd: mod(enemyObj.mnd),
      isImmobile, isParalyzed, isBlinded, isSlowed, isBurned
    };
  }
  return {};
}

function createRoom() {
  if (typeof Peer === 'undefined') return alert("Libreria PeerJS non caricata!");
  const roomCode = 'KONOHA-' + Math.floor(1000 + Math.random() * 9000);
  peer = new Peer(roomCode); isHost = true; clientConns = new Array();
  peer.on('open', (id) => { document.getElementById('room-status').innerText = `👑 Stanza creata! Codice: ${id}`; initSoloParty(); });
  peer.on('connection', (conn) => {
    clientConns.push(conn); conn.on('data', (msg) => handleHostReceive(conn, msg));
    conn.on('close', () => { clientConns = clientConns.filter(c => c !== conn); partyMembers = partyMembers.filter(m => m.id !== conn.peer); broadcastState(); });
  });
}

function joinRoom() {
  const code = document.getElementById('join-code').value.trim().toUpperCase();
  if (!code || typeof Peer === 'undefined') return alert("Inserisci un codice stanza valido!");
  peer = new Peer(); isHost = false;
  peer.on('open', () => {
    hostConn = peer.connect(code);
    hostConn.on('open', () => {
      document.getElementById('room-status').innerText = `🤝 Connesso alla stanza ${code}!`;
      document.getElementById('mission-starters').classList.add('hidden');
      hostConn.send({ type: 'JOIN', ninja: buildMySummary() });
    });
    hostConn.on('data', (msg) => {
      if (msg.type === 'SYNC') { partyMembers = msg.party; pbcState = msg.pbc; plannedMove = null; applyMyStatsFromParty(); renderPartyBar(); renderPbCBoard(); }
      if (msg.type === 'TICK_CD') { tickMyCooldowns(); refreshActionMenus(); }
    });
  });
}

function tickMyCooldowns() { Object.keys(myCooldowns).forEach(k => { myCooldowns[k]--; if (myCooldowns[k] <= 0) delete myCooldowns[k]; }); }
function applyMyStatsFromParty() { const me = partyMembers.find(m => m.id === (peer ? peer.id : 'local')); if (me) { player.hp = me.hp; player.chakra = me.chakra; savePlayer(); } }
function broadcastState(tickCd = false) {
  if (tickCd) tickMyCooldowns(); applyMyStatsFromParty(); renderPartyBar(); renderPbCBoard();
  const payload = { type: 'SYNC', party: partyMembers, pbc: pbcState };
  clientConns.forEach(c => { if (c.open) { if (tickCd) c.send({ type: 'TICK_CD' }); c.send(payload); } });
}
function renderPartyBar() {
  const bar = document.getElementById('party-bar'); if (!bar) return;
  bar.innerHTML = partyMembers.map(m => `<div style="background:#fbf4e6;border:2px solid #9c7f54;border-radius:8px;padding:6px 10px;min-width:180px;"><strong>🥷 ${m.name}</strong> <small>(${m.rank || 'Genin'} Lv.${m.level})</small><br><small>❤️ ${m.hp}/${m.maxHp} | 🔵 ${m.chakra}/${m.maxChakra}</small></div>`).join('');
}

function getMyMaxMoveMeters() { return getLiveCombatStats('player').speed || 8; }
function onDashToggle() {
  if (document.getElementById('dash-mode-check')?.checked) { selectedBonusAction = 'none'; selectedMainAction = 'none'; }
  plannedMove = null; renderTacticalGrid(); refreshActionMenus();
}
function toggleDofusTacticalMode() { dofusTacticalMode = !dofusTacticalMode; renderTacticalGrid(); }

function selectGridCell(x, y) {
  if (pbcState.phase !== 'combat' || pbcState.pendingReaction) return;
  if ((pbcState.obstacles || new Array()).some(o => o.x === x && o.y === y) || (pbcState.enemies || new Array()).some(e => e.hp > 0 && e.gx === x && e.gy === y)) return;
  const distM = Math.max(Math.abs(x - pbcState.playerPos.x), Math.abs(y - pbcState.playerPos.y)) * CELL_METERS;
  if (distM > getMyMaxMoveMeters()) return alert(`Troppo lontano! Massimo ${getMyMaxMoveMeters()}m.`);
  plannedMove = { x, y }; renderTacticalGrid(); refreshActionMenus();
}

function selectTargetEnemy(enemyId) {
  if (pbcState.phase !== 'combat' || pbcState.pendingReaction) return;
  selectedTargetId = (selectedTargetId === enemyId) ? null : enemyId;
  renderTacticalGrid(); refreshActionMenus();
}

function getPlayerSprite2DHtml() {
  const look = player?.look || { hairStyle: 'Acconciatura A', hairColor: 'original', outfitStyle: 'Stile A' };
  const head = (typeof getHeadbandFile === 'function') ? getHeadbandFile(player?.village) : 'Copricapo Foglia.png';
  const hairHtml = (typeof renderHairLayerHtml === 'function') ? renderHairLayerHtml(look.hairStyle, look.hairColor, 'width:100%;height:100%;object-fit:contain;object-position:bottom center;') : '';
  const aura = pbcState.concentration ? 'drop-shadow(0 0 7px #ef4444)' : 'drop-shadow(0 2px 3px rgba(0,0,0,0.65))';
  return `<div class="arena-unit" style="position:relative;width:54px;height:76px;pointer-events:none;animation:spriteIdle 1.8s ease-in-out infinite;"><div style="position:absolute;bottom:2px;left:50%;transform:translateX(-50%);width:34px;height:12px;background:rgba(0,0,0,0.45);border-radius:50%;"></div><div style="position:relative;width:100%;height:72px;filter:${aura};"><img src="Img/${look.outfitStyle}.png" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:bottom center;z-index:1;">${hairHtml}<img src="Img/${head}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:bottom center;z-index:3;"></div></div>`;
}

function getEnemySprite2DHtml(en) {
  const pct = Math.max(4, Math.min(100, Math.round((en.hp / Math.max(1, en.maxHp)) * 100)));
  const col = en.role === 'Ninjutser' ? '#7f1d1d' : (en.role === 'Genjutser' ? '#581c87' : (en.role === 'Ibrido' ? '#991b1b' : '#374151'));
  return `<div class="arena-unit" style="position:relative;width:46px;height:66px;pointer-events:none;animation:spriteIdle 2.1s ease-in-out infinite;"><div style="position:absolute;bottom:2px;left:50%;transform:translateX(-50%);width:32px;height:11px;background:rgba(0,0,0,0.45);border-radius:50%;"></div><svg viewBox="0 0 40 56" style="position:absolute;bottom:4px;left:3px;width:40px;height:56px;overflow:visible;"><path d="M12 22 L28 22 L31 42 L23 42 L22 51 L18 51 L17 42 L9 42 Z" fill="${col}" stroke="#090d16" stroke-width="1.5"/><circle cx="20" cy="13" r="8.5" fill="#e5c7a3" stroke="#090d16" stroke-width="1.5"/><path d="M12 10 Q20 3 28 10 L28 13 L12 13 Z" fill="#1f2937"/><rect x="14" y="10" width="12" height="3.2" rx="1" fill="#9ca3af"/></svg><div style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:36px;height:5px;background:#111827;border:1px solid #000;border-radius:3px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:#ef4444;"></div></div></div>`;
}

const KONOHA_ARENA_OBSTACLES = [
  { x: 0, y: 0, type: 'wall' }, { x: 1, y: 0, type: 'wall' }, { x: 2, y: 0, type: 'wall' }, { x: 5, y: 0, type: 'wall' }, { x: 6, y: 0, type: 'wall' }, { x: 7, y: 0, type: 'wall' },
  { x: 12, y: 0, type: 'wall' }, { x: 13, y: 0, type: 'wall' }, { x: 13, y: 1, type: 'wall' }, { x: 13, y: 2, type: 'wall' }, { x: 13, y: 3, type: 'wall' },
  { x: 0, y: 7, type: 'wall' }, { x: 0, y: 8, type: 'wall' }, { x: 0, y: 9, type: 'wall' }, { x: 1, y: 9, type: 'wall' }, { x: 2, y: 9, type: 'wall' },
  { x: 8, y: 9, type: 'wall' }, { x: 9, y: 9, type: 'wall' }, { x: 10, y: 9, type: 'wall' }, { x: 11, y: 9, type: 'wall' }, { x: 12, y: 9, type: 'wall' }, { x: 13, y: 8, type: 'wall' }, { x: 13, y: 9, type: 'wall' },
  { x: 4, y: 2, type: 'cover' }, { x: 8, y: 7, type: 'cover' }, { x: 10, y: 6, type: 'cover' }
];

function hasClearLineOfSight(posA, posB) {
  const walls = (pbcState.obstacles || new Array()).filter(o => o.icon === '🧱');
  if (walls.length === 0) return true;
  const steps = Math.max(Math.abs(posB.x - posA.x), Math.abs(posB.y - posA.y));
  for (let i = 1; i < steps; i++) {
    const t = i / steps, cx = Math.round(posA.x + (posB.x - posA.x) * t), cy = Math.round(posA.y + (posB.y - posA.y) * t);
    if (walls.some(w => w.x === cx && w.y === cy)) return false;
  }
  return true;
}

function getSelectedActionRangeCells() {
  if (!player || selectedMainAction === 'none') return 0;
  const live = getLiveCombatStats('player');
  if (selectedMainAction === 'basic_atk') {
    const der = getDerivedStats(player);
    const ammo = typeof pbcState.playerKunaiAmmo === 'number' ? pbcState.playerKunaiAmmo : ((player.backpack?.kunai || 0) + 4);
    const rawR = der.eqWeapons.length > 0 ? Math.max(...der.eqWeapons.map(w => w.maxRange || 2)) : 2;
    const effR = (rawR > 2 && ammo <= 0) ? 2 : rawR;
    return Math.max(1, Math.floor(((live.isBlinded && effR > 4) ? 4 : effR) / CELL_METERS));
  }
  const j = getAvailableJutsusForPlayer(player).find(x => x.id === selectedMainAction);
  if (!j) return 0;
  const liveR = getEffectiveRangeMeters(getJutsuStats(j, player).finalRange, live.isBlinded);
  return liveR === 0 ? 0 : Math.max(1, Math.floor(liveR / CELL_METERS));
}

function renderTacticalGrid() {
  const container = document.getElementById('tactical-grid-box'); if (!container) return;
  if (pbcState.phase !== 'combat') { container.innerHTML = ''; return; }

  pbcState.obstacles = KONOHA_ARENA_OBSTACLES.map(o => ({ x: o.x, y: o.y, icon: o.type === 'wall' ? '🧱' : '🌲' }));
  const maxM = getMyMaxMoveMeters(), maxCells = Math.floor(maxM / CELL_METERS), curPos = pbcState.playerPos || { x: 3, y: 4 };
  const originPos = plannedMove || curPos, atkCells = getSelectedActionRangeCells(), hasByakugan = pbcState.concentration?.id === 'hy_1';
  const aliveEnemies = (pbcState.enemies || new Array()).filter(e => e.hp > 0);
  const halfW = 31, halfH = 18, originX = 415, originY = 105;
  const isoX = (gx, gy) => originX + (gx - gy) * halfW, isoY = (gx, gy) => originY + (gx + gy) * halfH;

  let html = `<style>@keyframes spriteIdle{0%,100%{transform:translateY(0)}50%{transform:translateY(-2.5px)}}.iso-cell-hover:hover{fill:rgba(250,204,21,.42)!important;stroke:#fde047!important;stroke-width:1.6!important}</style>
  <div style="margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;font-size:0.82rem;background:#2b231a;color:#f3efe6;padding:6px 10px;border-radius:6px;">
    <span>🏯 <strong>Arena (2m/cas.)</strong> — Passo: <strong>${maxM}m</strong>${atkCells > 0 ? ` | 🎯 Gittata: <strong>${atkCells * CELL_METERS}m</strong> (<span style="color:#38bdf8;">■ Libera</span> / <span style="color:#f87171;">■ Visuale Bloccata</span>)` : ''}</span>
    <div style="display:flex;gap:5px;align-items:center;">
      <button type="button" onclick="toggleDofusTacticalMode()" style="padding:3px 7px;font-size:0.78rem;background:${dofusTacticalMode ? '#2563eb' : '#4b5563'};">${dofusTacticalMode ? '🖼️ Mappa' : '👁️ Griglia'}</button>
      <label style="display:inline-flex;align-items:center;gap:4px;margin:0;cursor:pointer;background:#991b1b;color:#fff;padding:3px 8px;border-radius:5px;font-weight:bold;"><input type="checkbox" id="dash-mode-check" onchange="onDashToggle()" ${document.getElementById('dash-mode-check')?.checked ? 'checked' : ''} style="width:auto;margin:0;">🏃 Scatto (Vel. ×2)</label>
    </div>
  </div>
  <div style="position:relative;width:100%;overflow-x:auto;border-radius:10px;border:3px solid #4a3825;background:#1c1917;display:flex;justify-content:center;">
  <div style="position:relative;width:920px;height:518px;flex-shrink:0;background-image:url('Img/arena_konoha.png');background-size:100% 100%;">`;

  if (dofusTacticalMode) html += `<div style="position:absolute;inset:0;background:rgba(24,28,36,0.82);z-index:0;"></div>`;
  let svgTiles = `<svg viewBox="0 0 920 518" style="position:absolute;inset:0;width:100%;height:100%;z-index:1;">`;
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const cx = isoX(x, y), cy = isoY(x, y), obs = KONOHA_ARENA_OBSTACLES.find(o => o.x === x && o.y === y), enemy = aliveEnemies.find(e => e.gx === x && e.gy === y);
      const isP = curPos.x === x && curPos.y === y, isPl = plannedMove && plannedMove.x === x && plannedMove.y === y;
      const canMove = !obs && !enemy && !isP && Math.max(Math.abs(x - curPos.x), Math.abs(y - curPos.y)) <= maxCells;
      const atkDist = Math.max(Math.abs(x - originPos.x), Math.abs(y - originPos.y));
      const inAtk = atkCells > 0 && !(x === originPos.x && y === originPos.y) && atkDist <= atkCells;
      const losOk = !inAtk || atkDist <= 1 || hasByakugan || (!obs && hasClearLineOfSight(originPos, { x, y }));
      const isTarget = enemy && (selectedTargetId === enemy.id || (!selectedTargetId && enemy === aliveEnemies.at(0)));

      let fill = 'rgba(255,255,255,0.01)', stroke = dofusTacticalMode ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.08)', sw = '0.8';
      if (isP) { fill = 'rgba(37,99,235,0.48)'; stroke = '#60a5fa'; sw = '1.6'; }
      else if (isPl) { fill = 'rgba(34,197,94,0.55)'; stroke = '#fde047'; sw = '2'; }
      else if (inAtk) {
        if (losOk) { fill = enemy ? 'rgba(250,204,21,0.62)' : 'rgba(14,165,233,0.34)'; stroke = enemy ? '#fde047' : '#38bdf8'; sw = enemy ? '2.2' : '1.3'; }
        else { fill = 'rgba(220,38,38,0.45)'; stroke = '#f87171'; sw = '1.3'; }
      } else if (enemy) { fill = isTarget ? 'rgba(249,115,22,0.50)' : 'rgba(220,38,38,0.35)'; stroke = isTarget ? '#fde047' : '#f87171'; sw = isTarget ? '2' : '1.4'; }
      else if (obs && dofusTacticalMode) { fill = 'rgba(15,23,42,0.85)'; stroke = '#94a3b8'; }
      else if (canMove) { fill = 'rgba(132,204,22,0.24)'; stroke = 'rgba(254,240,138,0.65)'; sw = '1'; }

      const clickAttr = enemy ? `onclick="selectTargetEnemy('${enemy.id}')" class="iso-cell-hover" style="cursor:crosshair;"`
        : (canMove ? `onclick="selectGridCell(${x},${y})" class="iso-cell-hover" style="cursor:pointer;"` : '');
      const pts = `${cx},${cy - halfH} ${cx + halfW},${cy} ${cx},${cy + halfH} ${cx - halfW},${cy}`;
      svgTiles += `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${clickAttr} />`;
    }
  }
  if (plannedMove) svgTiles += `<line x1="${isoX(curPos.x, curPos.y)}" y1="${isoY(curPos.x, curPos.y)}" x2="${isoX(plannedMove.x, plannedMove.y)}" y2="${isoY(plannedMove.x, plannedMove.y)}" stroke="#fde047" stroke-width="2.6" stroke-dasharray="5,4" />`;
  html += svgTiles + `</svg>`;

  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const cx = isoX(x, y), cy = isoY(x, y), z = 10 + x + y, enemy = aliveEnemies.find(e => e.gx === x && e.gy === y);
      if (enemy) html += `<div title="${enemy.name}" style="position:absolute;left:${cx}px;top:${cy}px;transform:translate(-50%,-86%);z-index:${z};pointer-events:none;">${getEnemySprite2DHtml(enemy)}</div>`;
      else if (curPos.x === x && curPos.y === y) html += `<div title="${player?.name || 'Tu'}" style="position:absolute;left:${cx}px;top:${cy}px;transform:translate(-50%,-86%);z-index:${z};pointer-events:none;">${getPlayerSprite2DHtml()}</div>`;
      else if (plannedMove && plannedMove.x === x && plannedMove.y === y) {
        const m = Math.max(Math.abs(plannedMove.x - curPos.x), Math.abs(plannedMove.y - curPos.y)) * CELL_METERS;
        html += `<div style="position:absolute;left:${cx}px;top:${cy - 6}px;transform:translate(-50%,-50%);background:#14532d;color:#fde047;border:1px solid #fde047;font-size:0.72rem;font-weight:bold;padding:1px 6px;border-radius:4px;z-index:99;pointer-events:none;">${m}m</div>`;
      }
    }
  }
  container.innerHTML = html + `</div></div>`;
}

function selectActionButton(slot, val) {
  if (slot === 'bonus') {
    selectedBonusAction = (selectedBonusAction === val) ? 'none' : val;
    const allJ = getAvailableJutsusForPlayer(player);
    if (allJ.find(j => j.id === selectedBonusAction) && allJ.find(j => j.id === selectedMainAction)) {
      selectedMainAction = 'basic_atk';
    }
  } else if (slot === 'main') {
    selectedMainAction = (selectedMainAction === val) ? 'none' : val;
  } else if (slot === 'item') {
    selectedItemAction = (selectedItemAction === val) ? 'none' : val;
  }
  renderTacticalGrid();
  refreshActionMenus();
}

function getOrCreateFloatingTooltip() {
  let tip = document.getElementById('combat-skill-tooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'combat-skill-tooltip';
    tip.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;display:none;max-width:340px;background:#18181b;border:2px solid #facc15;color:#f4f4f5;padding:10px 12px;border-radius:10px;font-size:0.82rem;line-height:1.45;box-shadow:0 8px 24px rgba(0,0,0,0.75);';
    document.body.appendChild(tip);
  }
  return tip;
}

function positionFloatingTooltip(ev) {
  const tip = getOrCreateFloatingTooltip();
  if (tip.style.display === 'none' || !ev) return;
  tip.style.left = Math.min(window.innerWidth - 360, Math.max(12, ev.clientX - 150)) + 'px';
  tip.style.top = Math.max(12, ev.clientY - tip.offsetHeight - 16) + 'px';
}

function showCombatSkillTooltip(skillId, ev) {
  const tip = getOrCreateFloatingTooltip(), live = getLiveCombatStats('player');
  if (skillId === 'flash_step') {
    tip.innerHTML = `<strong style="color:#fde047;">⚡ Dislocazione Istantanea</strong> [Azione Bonus • 15 CP]<br>Aumenta la velocità di <strong>+6m</strong> (Totale: <strong>${live.speed + 6}m</strong>).`;
    tip.style.display = 'block'; positionFloatingTooltip(ev); return;
  }
  if (skillId === 'basic_atk') {
    const der = getDerivedStats(player), wNames = der.eqWeapons.length > 0 ? der.eqWeapons.map(w => w.name).join('+') : 'Mani Nude';
    const rawR = der.eqWeapons.length > 0 ? Math.max(...der.eqWeapons.map(w => w.maxRange || 2)) : 2;
    const ammo = typeof pbcState.playerKunaiAmmo === 'number' ? pbcState.playerKunaiAmmo : ((player.backpack?.kunai || 0) + 4);
    const effR = (rawR > 2 && ammo <= 0) ? 2 : rawR;
    const liveR = (live.isBlinded && effR > 4) ? 4 : effR, avgD = Math.round(5 + (der.effStats.tai || 5) + (der.weaponDmgBonus || 0));
    const ammoLine = rawR > 2 ? `<br>🗡️ Munizioni da lancio: <strong>${ammo}</strong> (recuperate a fine scontro)` : '';
    tip.innerHTML = `<strong style="color:#fca5a5;">🗡️ ${wNames}</strong> [Azione • 0 CP]<br>💥 Danno: <strong>${Math.max(2, Math.round(avgD * 0.85))}–${Math.round(avgD * 1.15)} HP</strong> | 🎯 Tiro: <strong>${formatMod(live.atkTai)}</strong> | 📏 Gittata: <strong>${liveR}m</strong>${ammoLine}`;
    tip.style.display = 'block'; positionFloatingTooltip(ev); return;
  }
  const j = getAvailableJutsusForPlayer(player).find(x => x.id === skillId);
  if (!j) return;
  const info = getJutsuStats(j, player), liveR = getEffectiveRangeMeters(info.finalRange, live.isBlinded);
  const rangeTxt = liveR === 0 ? 'Personale (0m)' : `${liveR}m${live.isBlinded && parseInt(info.finalRange, 10) > 4 ? ' (Accecato)' : ''}`;
  const dcVal = j.type === 'gen' ? live.dcGen : (j.type === 'tai' ? live.dcTai : live.dcNin);
  const saveName = j.saveStat === 'mnd' ? 'Mente' : 'Costituzione';
  const det = new Array();
  if (j.utility) det.push(`🧭 Bonus Prova d20: <strong>+${j.utilityBonus}</strong>`);
  else if (j.category === 'damage') det.push(`💥 Danno: <strong>${info.minDmg}–${info.maxDmg} HP</strong>`);
  else if (j.category === 'heal') {
    const hA = Math.round(((j.baseHeal || 20) + (getEffectiveStats(player).mnd || 5) * (j.healMult || 2)) * (info.mastery >= 5 ? 1.4 : (info.mastery >= 3 ? 1.2 : 1)));
    det.push(`💚 Cura: <strong>+${hA} HP</strong>${j.cleanse ? ' + Purifica' : ''}`);
  } else if (['buff', 'reaction'].includes(j.category)) det.push(`✨ Effetto: <strong>+${info.finalBonusVal}</strong> (${info.finalDuration}r)`);
  const stId = j.statusId || j.statusChance;
  if (stId && STATUS_CATALOG[stId]) {
    det.push(`⛓️ ${STATUS_CATALOG[stId].icon} <strong>${STATUS_CATALOG[stId].name}</strong> (Potenza ${info.finalPotency}${stId === 'burned' ? ', ' + info.finalDotDmg + ' danni/t' : ''}, ${info.finalDuration}r • TS ${saveName} vs CD <strong>${dcVal}</strong>)`);
  }
  if (j.extraStatusId && STATUS_CATALOG[j.extraStatusId]) det.push(`🎯 Extra: <strong>${STATUS_CATALOG[j.extraStatusId].name}</strong> (-${info.finalPotency} Difese)`);
  if (j.concentration) det.push(`👁️ <strong>Concentrazione</strong>`);
  if (j.maintenance) det.push(`⛓️ <strong>Mantenimento (${j.upkeepChakra} CP/t)</strong>`);
  tip.innerHTML = `<strong style="color:#fde047;">${j.name}</strong> <small>[Grado ${info.mastery}/5 • ${info.finalChakra} CP • CD ${info.finalCd}r]</small><br>${det.join('<br>')}<br>📏 Gittata: <strong>${rangeTxt}</strong> | 🎯 Bersagli: <strong>${j.targets}</strong><br><em style="color:#a1a1aa;font-size:0.78rem;">${j.desc}</em>`;
  tip.style.display = 'block'; positionFloatingTooltip(ev);
}

function hideCombatSkillTooltip() {
  const tip = document.getElementById('combat-skill-tooltip');
  if (tip) tip.style.display = 'none';
}

function refreshActionMenus() {
  if (!player) return;
  const controlsBox = document.getElementById('mission-controls-box');
  const gridBox = document.getElementById('tactical-grid-box');
  if (!controlsBox) return;

  controlsBox.querySelectorAll('select').forEach(s => {
    if (s.parentElement && s.parentElement !== controlsBox) s.parentElement.style.display = 'none';
    else s.style.display = 'none';
  });

  let wrap = document.getElementById('dofus-hud-bar');
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'dofus-hud-bar'; }
  if (pbcState.phase === 'combat' && gridBox && gridBox.parentElement) {
    if (wrap.previousElementSibling !== gridBox) gridBox.insertAdjacentElement('afterend', wrap);
  } else {
    const txtInput = document.getElementById('pbc-action-input');
    if (txtInput && wrap.nextElementSibling !== txtInput) controlsBox.insertBefore(wrap, txtInput);
  }

  const allJ = getAvailableJutsusForPlayer(player), der = getDerivedStats(player), live = getLiveCombatStats('player');

  if (pbcState.pendingReaction) {
    const pr = pbcState.pendingReaction;
    const readyR = player.jutsus.map(id => allJ.find(j => j.id === id))
      .filter(j => j && j.category === 'reaction' && !(myCooldowns[j.id] > 0) && player.chakra >= getJutsuStats(j, player).finalChakra);
    const rBtns = readyR.map(r => {
      const rI = getJutsuStats(r, player);
      return `<button type="button" onmouseenter="showCombatSkillTooltip('${r.id}',event)" onmousemove="positionFloatingTooltip(event)" onmouseleave="hideCombatSkillTooltip()" onclick="resolvePendingReaction('${r.id}')" style="background:#0f766e;border:2px solid #5eead4;color:#fff;padding:8px 12px;border-radius:8px;font-weight:bold;cursor:pointer;">🔄 ${r.name} (-${rI.finalChakra} CP | +${rI.finalBonusVal} Difesa)</button>`;
    }).join('');
    wrap.innerHTML = `<div style="margin:8px 0;background:#134e4a;border:2px solid #2dd4bf;border-radius:10px;padding:10px;color:#f0fdfa;">
      <div style="font-weight:bold;margin-bottom:6px;">⚠️ FINESTRA DI REAZIONE (Turno di ${pr.enemyName})</div>
      <p style="margin:0 0 8px;font-size:0.86rem;"><strong>${pr.enemyName}</strong> sta per colpirti con <strong>${pr.attackName}</strong>! Vuoi usare una <strong>Reazione</strong> (1/round)?</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">${rBtns}<button type="button" onclick="resolvePendingReaction('none')" style="background:#374151;border:1px solid #9ca3af;color:#fff;padding:8px 12px;border-radius:8px;cursor:pointer;">❌ Risparmia Chakra</button></div>
    </div>`;
    return;
  }

  if (pbcState.phase === 'stage') {
    const uBtns = player.jutsus.map(id => allJ.find(j => j.id === id)).filter(j => j && j.utility).map(u => {
      const st = selectedBonusAction === u.id ? 'background:#0369a1;border:2px solid #fde047;color:#fde047;' : 'background:#1e293b;border:1px solid #38bdf8;color:#e0f2fe;';
      return `<button type="button" onmouseenter="showCombatSkillTooltip('${u.id}',event)" onmousemove="positionFloatingTooltip(event)" onmouseleave="hideCombatSkillTooltip()" onclick="selectActionButton('bonus','${u.id}')" style="padding:6px 10px;border-radius:7px;font-size:0.8rem;font-weight:bold;cursor:pointer;${st}">🧭 ${u.name} (-${u.chakra} CP | +${u.utilityBonus} Prova)</button>`;
    }).join('');
    wrap.innerHTML = `<div style="margin-bottom:8px;background:#1c1917;border:1.5px solid #0284c7;border-radius:8px;padding:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div>
        <div style="font-size:0.78rem;color:#7dd3fc;font-weight:bold;margin-bottom:5px;">🧭 Tecniche di Esplorazione (Opzionale):</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">${uBtns || '<small style="color:#a8a29e;">Nessuna tecnica di esplorazione.</small>'}</div>
      </div>
      <button type="button" onclick="document.getElementById('pbc-action-input').value='Pronto, proseguo!'; sendPlayerAction();" style="background:linear-gradient(180deg,#84cc16 0%,#4d7c0f 100%);border:2px solid #ecfccb;color:#052e16;font-weight:900;padding:8px 14px;border-radius:8px;cursor:pointer;font-size:0.84rem;">➡️ Prosegui Tappa</button>
    </div>`;
    return;
  }
  const moveLeftM = plannedMove ? Math.max(0, live.speed - Math.max(Math.abs(plannedMove.x - pbcState.playerPos.x), Math.abs(plannedMove.y - pbcState.playerPos.y)) * CELL_METERS) : live.speed;
  const actionLeft = selectedMainAction !== 'none' ? 0 : 1;
  const bonusLeft = selectedBonusAction !== 'none' ? 0 : 1;
  const readyReactsCount = player.jutsus.map(id => allJ.find(j => j.id === id)).filter(j => j && j.category === 'reaction' && !(myCooldowns[j.id] > 0) && player.chakra >= getJutsuStats(j, player).finalChakra).length;
  const reactLeft = (!live.isParalyzed && !live.isImmobile && readyReactsCount > 0) ? 1 : 0;

  const bonusList = player.jutsus.map(id => allJ.find(j => j.id === id)).filter(j => j && !j.utility && ['buff', 'heal', 'toggle'].includes(j.category));
  const hasBonusJutsu = bonusList.some(b => b.id === selectedBonusAction);
  let bonusSlotsHtml = `<button type="button" onmouseenter="showCombatSkillTooltip('flash_step',event)" onmousemove="positionFloatingTooltip(event)" onmouseleave="hideCombatSkillTooltip()" onclick="selectActionButton('bonus','flash_step')" style="padding:5px 8px;border-radius:6px;font-size:0.76rem;font-weight:bold;cursor:pointer;${selectedBonusAction === 'flash_step' ? 'background:#d97706;border:2px solid #fef08a;color:#fff;' : 'background:#27272a;border:1px solid #52525b;color:#e4e4e7;'}">⚡ +6m <small>(15)</small></button>`;
  bonusList.forEach(b => {
    const info = getJutsuStats(b, player), cd = myCooldowns[b.id] || 0;
    const st = cd > 0 ? 'background:#18181b;border:1px solid #3f3f46;color:#71717a;opacity:0.5;cursor:not-allowed;' : (selectedBonusAction === b.id ? 'background:#b45309;border:2px solid #fef08a;color:#fff;' : 'background:#27272a;border:1px solid #d97706;color:#fef3c7;');
    bonusSlotsHtml += `<button type="button" onmouseenter="showCombatSkillTooltip('${b.id}',event)" onmousemove="positionFloatingTooltip(event)" onmouseleave="hideCombatSkillTooltip()" ${cd > 0 ? 'disabled' : ''} onclick="selectActionButton('bonus','${b.id}')" style="padding:5px 8px;border-radius:6px;font-size:0.76rem;font-weight:bold;cursor:pointer;${st}">${cd > 0 ? `⏳ ${b.name} (${cd}r)` : `⚡ ${b.name} (${info.finalChakra})`}</button>`;
  });

  const wNames = der.eqWeapons.length > 0 ? der.eqWeapons.map(w => w.name).join('+') : 'Mani Nude';
  const rawWepR = der.eqWeapons.length > 0 ? Math.max(...der.eqWeapons.map(w => w.maxRange || 2)) : 2;
  const ammoLeft = typeof pbcState.playerKunaiAmmo === 'number' ? pbcState.playerKunaiAmmo : ((player.backpack?.kunai || 0) + 4);
  const effWepR = (rawWepR > 2 && ammoLeft <= 0) ? 2 : rawWepR;
  const liveWepR = (live.isBlinded && effWepR > 4) ? 4 : effWepR;
  const ammoTag = rawWepR > 2 ? ` (${ammoLeft})` : '';
  let mainSlotsHtml = `<button type="button" onmouseenter="showCombatSkillTooltip('basic_atk',event)" onmousemove="positionFloatingTooltip(event)" onmouseleave="hideCombatSkillTooltip()" onclick="selectActionButton('main','basic_atk')" style="padding:5px 8px;border-radius:6px;font-size:0.76rem;font-weight:bold;cursor:pointer;${selectedMainAction === 'basic_atk' ? 'background:#b91c1c;border:2px solid #fef08a;color:#fff;' : 'background:#27272a;border:1px solid #ef4444;color:#fee2e2;'}">🗡️ ${wNames}${ammoTag} <small>(${liveWepR}m)</small></button>`;

  player.jutsus.map(id => allJ.find(j => j.id === id)).filter(j => j && !j.utility && (j.category === 'damage' || j.category === 'debuff')).forEach(m => {
    const info = getJutsuStats(m, player), cd = myCooldowns[m.id] || 0;
    const liveR = getEffectiveRangeMeters(info.finalRange, live.isBlinded);
    const isNara = pbcState.maintenance && pbcState.maintenance.id === 'na_1' && m.id === 'na_2';
    const dis = cd > 0 || hasBonusJutsu || ((live.isImmobile || Boolean(pbcState.maintenance)) && !isNara);
    const st = dis ? 'background:#18181b;border:1px solid #3f3f46;color:#71717a;opacity:0.5;cursor:not-allowed;' : (selectedMainAction === m.id ? 'background:#b91c1c;border:2px solid #fef08a;color:#fff;' : 'background:#27272a;border:1px solid #dc2626;color:#fef2f2;');
    const icon = m.category === 'debuff' ? '⛓️' : '🔥';
    mainSlotsHtml += `<button type="button" onmouseenter="showCombatSkillTooltip('${m.id}',event)" onmousemove="positionFloatingTooltip(event)" onmouseleave="hideCombatSkillTooltip()" ${dis ? 'disabled' : ''} onclick="selectActionButton('main','${m.id}')" style="padding:5px 8px;border-radius:6px;font-size:0.76rem;font-weight:bold;cursor:pointer;${st}">${cd > 0 ? `⏳ ${m.name} (${cd}r)` : `${icon} ${m.name} (${info.finalChakra} CP • ${liveR}m)`}</button>`;
  });

  let itemSlotsHtml = '';
  CONSUMABLE_CATALOG.forEach(obj => {
    const qty = (player.backpack && player.backpack[obj.id]) || 0;
    const isOut = qty <= 0;
    if (isOut && selectedItemAction === obj.id) selectedItemAction = 'none';
    const st = isOut ? 'background:#18181b;border:1px solid #3f3f46;color:#71717a;opacity:0.45;cursor:not-allowed;' : (selectedItemAction === obj.id ? 'background:#15803d;border:2px solid #fef08a;color:#fff;' : 'background:#27272a;border:1px solid #22c55e;color:#dcfce7;');
    itemSlotsHtml += `<button type="button" title="${obj.desc}" ${isOut ? 'disabled' : ''} onclick="selectActionButton('item','${obj.id}')" style="padding:4px 7px;border-radius:6px;font-size:0.74rem;font-weight:bold;cursor:pointer;${st}">🎒 ${obj.name} (${qty})</button>`;
  });

  const concTag = pbcState.concentration ? ` • 👁️ Conc: ${pbcState.concentration.name} (${pbcState.concentration.rounds}r)` : '';
  const maintTag = pbcState.maintenance ? ` • ⛓️ Mant: ${pbcState.maintenance.name} (${pbcState.maintenance.rounds}r)` : '';
  const topStats = `<div style="display:flex;flex-wrap:wrap;gap:10px;font-size:0.74rem;color:#d4d4d8;border-bottom:1px solid #3f3f46;padding-bottom:5px;margin-bottom:7px;"><span>⚔️ Tiro: <strong>Tai ${formatMod(live.atkTai)} | Nin ${formatMod(live.atkNin)} | Gen ${formatMod(live.atkGen)}</strong></span><span>🛡️ Difese: <strong>${live.defTai}/${live.defNin}/${live.defGen}</strong></span><span>🎯 CD: <strong>Nin ${live.dcNin} | Gen ${live.dcGen}</strong>${concTag}${maintTag}</span></div>`;
  const orbsHtml = `<div style="display:flex;align-items:center;gap:6px;"><div title="Punti Vita" style="width:48px;height:48px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ef4444,#7f1d1d);border:2px solid #fca5a5;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:0.72rem;line-height:1.1;"><span>❤️</span><strong>${player.hp}</strong><small style="font-size:0.6rem;">/${player.maxHp}</small></div><div title="Chakra" style="width:48px;height:48px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#3b82f6,#1e3a8a);border:2px solid #93c5fd;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:0.72rem;line-height:1.1;"><span>🔵</span><strong>${player.chakra}</strong><small style="font-size:0.6rem;">/${player.maxChakra}</small></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:0.72rem;"><span style="background:#14532d;border:1px solid #4ade80;padding:2px 6px;border-radius:5px;text-align:center;">👟 <strong>${moveLeftM}m</strong></span><span style="background:${actionLeft ? '#7f1d1d' : '#27272a'};border:1px solid ${actionLeft ? '#f87171' : '#52525b'};padding:2px 6px;border-radius:5px;text-align:center;">⚔️ <strong>${actionLeft}/1</strong></span><span style="background:${bonusLeft ? '#78350f' : '#27272a'};border:1px solid ${bonusLeft ? '#fbbf24' : '#52525b'};padding:2px 6px;border-radius:5px;text-align:center;">⚡ <strong>${bonusLeft}/1</strong></span><span style="background:${reactLeft ? '#134e4a' : '#27272a'};border:1px solid ${reactLeft ? '#2dd4bf' : '#52525b'};padding:2px 6px;border-radius:5px;text-align:center;">🔄 <strong>${reactLeft}/1</strong></span></div></div>`;
  const rowsHtml = `<div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:5px;"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;"><span style="font-size:0.7rem;color:#fbbf24;font-weight:bold;min-width:68px;">⚡ AZ. BONUS:</span>${bonusSlotsHtml}</div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;"><span style="font-size:0.7rem;color:#f87171;font-weight:bold;min-width:68px;">⚔️ AZIONE:</span>${mainSlotsHtml}</div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;"><span style="font-size:0.7rem;color:#4ade80;font-weight:bold;min-width:68px;">🎒 OGGETTI:</span>${itemSlotsHtml}</div></div>`;
  const passBtn = `<button type="button" onclick="sendPlayerAction()" style="background:linear-gradient(180deg,#84cc16 0%,#4d7c0f 100%);border:2px solid #ecfccb;color:#052e16;font-weight:900;padding:10px 14px;border-radius:10px;cursor:pointer;font-size:0.84rem;">⚔️ ESEGUI<br><small style="font-weight:bold;">/ Passa Turno</small></button>`;

  wrap.innerHTML = `<div style="margin-top:8px;background:linear-gradient(180deg,#27272a 0%,#18181b 100%);border:2px solid #52525b;border-radius:12px;padding:8px 10px;color:#f4f4f5;box-shadow:0 6px 18px rgba(0,0,0,0.6);">${topStats}<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">${orbsHtml}${rowsHtml}${passBtn}</div></div>`;
}

function getNextExamKey() {
  if (!player) return null;
  const r = player.rank || 'Genin';
  if (r === 'Genin' && player.level >= 5) return 'EXAM_CHUNIN';
  if (r === 'Chunin' && player.level >= 10) return 'EXAM_JONIN';
  if (r === 'Jonin' && player.level >= 15) return 'EXAM_KAGE';
  return null;
}

function refreshMissionButtons() {
  if (!player) return;
  const curRankVal = RANK_ORDER[player.rank || 'Genin'] || 1;
  ['D', 'C', 'B', 'A', 'S'].forEach(rKey => {
    const btn = document.getElementById('btn-miss-' + rKey), rule = (typeof MISSION_RANK_RULES !== 'undefined') ? MISSION_RANK_RULES[rKey] : null;
    if (btn && rule) btn.disabled = curRankVal < (RANK_ORDER[rule.reqRank] || 1) || player.level < rule.minLvl;
  });
  const examBtn = document.getElementById('btn-exam');
  if (examBtn) {
    const examKey = getNextExamKey();
    examBtn.style.display = (examKey && MISSION_RANK_RULES[examKey]) ? 'inline-block' : 'none';
    if (examKey && MISSION_RANK_RULES[examKey]) examBtn.innerText = MISSION_RANK_RULES[examKey].label;
  }
}

function startPromotionExam() { const k = getNextExamKey(); if (!k) return alert("Requisiti non soddisfatti!"); startPbCMission(k); }

function handleHostReceive(conn, msg) {
  if (msg.type === 'JOIN') { msg.ninja.id = conn.peer; partyMembers = partyMembers.filter(m => m.id !== conn.peer); partyMembers.push(msg.ninja); pbcState.logs.push(`<em>✨ ${msg.ninja.name} si è unito alla squadra!</em>`); broadcastState(); }
  else if (msg.type === 'ACTION') processComboTurnOnHost(msg.actorId, msg.actionText, msg.bonusId, msg.mainId, msg.itemId, msg.moveTarget, msg.isDash);
}

function returnToVillageFromMission() {
  pbcState.active = false; pbcState.concentration = null; pbcState.maintenance = null; pbcState.pendingReaction = null; pbcState.logs = new Array();
  plannedMove = null; selectedTargetId = null; selectedBonusAction = 'none'; selectedMainAction = 'none'; selectedItemAction = 'none';
  document.getElementById('pbc-area')?.classList.add('hidden');
  document.getElementById('village-hub-header')?.classList.remove('hidden');
  document.getElementById('btn-back-to-map')?.classList.remove('hidden');
  document.querySelector('.char-info-card')?.classList.remove('hidden');
  const leftCol = document.querySelector('#game-screen .left-hero-col'), gameLayout = document.querySelector('#game-screen .game-layout');
  if (leftCol) leftCol.classList.remove('hidden');
  if (gameLayout) gameLayout.style.gridTemplateColumns = '';
  refreshMissionButtons();
  if (typeof renderJutsuShop === 'function') renderJutsuShop();
  if (typeof renderInventoryPanel === 'function') renderInventoryPanel();
}

function renderPbCBoard() {
  const area = document.getElementById('pbc-area'); if (!area) return;
  const leftCol = document.querySelector('#game-screen .left-hero-col'), gameLayout = document.querySelector('#game-screen .game-layout');
  const inMissionView = pbcState.active || pbcState.logs.length > 0;

  if (inMissionView) {
    area.classList.remove('hidden'); document.getElementById('village-hub-header')?.classList.add('hidden');
    document.querySelector('.tabs')?.classList.add('hidden'); document.querySelector('.char-info-card')?.classList.add('hidden');
    if (leftCol) leftCol.classList.add('hidden'); if (gameLayout) gameLayout.style.gridTemplateColumns = '1fr';
  } else {
    area.classList.add('hidden'); document.getElementById('village-hub-header')?.classList.remove('hidden');
    document.querySelector('.tabs')?.classList.remove('hidden'); document.querySelector('.char-info-card')?.classList.remove('hidden');
    if (leftCol) leftCol.classList.remove('hidden'); if (gameLayout) gameLayout.style.gridTemplateColumns = '';
    return;
  }

  document.getElementById('btn-return-village')?.classList.toggle('hidden', pbcState.active);
  document.getElementById('mission-controls-box')?.classList.toggle('hidden', !pbcState.active);
  const splitLayout = document.getElementById('mission-split-layout');
  if (splitLayout) splitLayout.style.gridTemplateColumns = pbcState.phase === 'combat' ? '2fr 1fr' : '1fr';

  const progEl = document.getElementById('mission-progress'), aliveEnemies = (pbcState.enemies || new Array()).filter(e => e.hp > 0), mData = pbcState.missionData;
  if (progEl && mData) {
    const stars = '★'.repeat(mData.difficultyStars || 2) + '☆'.repeat(5 - (mData.difficultyStars || 2));
    if (pbcState.phase === 'stage') {
      const st = mData.stages.at(pbcState.stageIndex);
      progEl.innerHTML = `📜 <strong>${mData.title}</strong> [${stars}] | 📍 ${st.location} | <strong>${st.type === 'dialogue' ? '💬 ' + st.npcName : '🎲 ' + st.statLabel + ' (CD ' + st.dc + ')'}</strong>`;
    } else if (pbcState.phase === 'failed') progEl.innerHTML = `💀 <strong>MISSIONE FALLITA — Soccorso all'Ospedale</strong>`;
    else if (aliveEnemies.length > 0) {
      const activePos = plannedMove || pbcState.playerPos || { x: 3, y: 4 }, focusEn = aliveEnemies.find(e => e.id === selectedTargetId) || aliveEnemies.at(0);
      const dist0 = getGridDistanceMeters(activePos, focusEn);
      const turnBadges = (pbcState.turnOrder || new Array()).map((t, idx) => `<span style="background:${idx === pbcState.turnIndex ? '#facc15' : '#292524'};color:${idx === pbcState.turnIndex ? '#1c1917' : '#d6d3d1'};padding:1px 6px;border-radius:4px;font-size:0.74rem;font-weight:bold;">${t.side === 'player' ? '🥷' : '👹'} ${t.name}</span>`).join(' → ');
      const enemyList = aliveEnemies.map(e => {
        const pct = Math.max(4, Math.min(100, Math.round((e.hp / Math.max(1, e.maxHp)) * 100)));
        const stIcons = (pbcState.effects || new Array()).filter(ef => ef.target === 'enemy' && (!ef.targetId || ef.targetId === e.id) && ef.statusId).map(ef => `${STATUS_CATALOG[ef.statusId]?.icon || ''}${STATUS_CATALOG[ef.statusId]?.name || ''} (${ef.rounds}r)`).join(' ');
        return `<span onclick="selectTargetEnemy('${e.id}')" style="cursor:pointer;display:inline-flex;align-items:center;gap:5px;background:#292524;padding:2px 7px;border-radius:5px;border:1.5px solid ${focusEn.id === e.id ? '#fde047' : '#7f1d1d'};">👹 <strong>${e.name}</strong><span style="display:inline-block;width:46px;height:6px;background:#090d16;border-radius:3px;overflow:hidden;"><span style="display:block;width:${pct}%;height:100%;background:#ef4444;"></span></span>${stIcons ? `<small style="color:#fde047;">[${stIcons}]</small>` : ''}</span>`;
      }).join(' ');
      progEl.innerHTML = `<div style="display:flex;flex-direction:column;gap:4px;"><div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;"><span style="background:#422006;border:1px solid #f59e0b;padding:2px 8px;border-radius:5px;">⏳ <strong>Round ${pbcState.round || 1}</strong></span><span>🎯 Distanza: <strong>${dist0}m</strong></span>${enemyList}</div>${turnBadges ? `<div style="font-size:0.75rem;color:#e7e5e4;">⚡ Ordine Turno: ${turnBadges}</div>` : ''}</div>`;
    } else progEl.innerHTML = `🏆 <strong>MISSIONE COMPLETATA!</strong>`;
  }

  const logBox = document.getElementById('pbc-log');
  logBox.innerHTML = pbcState.logs.map(line => `<div style="margin-bottom:8px;">${line}</div>`).join('');
  logBox.scrollTop = logBox.scrollHeight;
  renderTacticalGrid(); refreshActionMenus();
}

async function startPbCMission(rankKey) {
  if (!isHost) return alert("Solo l'Host può avviare!");
  if (partyMembers.length === 0) initSoloParty();
  const isLesson = typeof ACADEMY_LESSONS !== 'undefined' && Boolean(ACADEMY_LESSONS[rankKey]);
  const rule = (!isLesson && typeof MISSION_RANK_RULES !== 'undefined') ? MISSION_RANK_RULES[rankKey] : null;
  if (rule && ((RANK_ORDER[player.rank || 'Genin'] || 1) < (RANK_ORDER[rule.reqRank] || 1) || player.level < rule.minLvl)) return alert("Requisiti non soddisfatti!");

  myCooldowns = {}; plannedMove = null; selectedTargetId = null; selectedBonusAction = 'none'; selectedMainAction = 'none'; selectedItemAction = 'none';
  const mData = pickRandomMissionData(rankKey, Math.max(...partyMembers.map(m => m.level || 1))), firstStage = mData.stages.at(0);
  const introLogs = [
    `<div style="background:rgba(139,69,19,0.12);border-left:4px solid #8b261d;padding:8px 10px;border-radius:6px;"><strong>📜 ${mData.title}</strong><br><strong>🏛️ Committente:</strong> ${mData.client}<br><strong>📍 Partenza:</strong> ${mData.startLocation}</div>`,
    `<strong>🗺️ Tappa 1 — ${firstStage.location}:</strong><br>${firstStage.desc}`,
    firstStage.type === 'dialogue' ? `🗣️ <strong>${firstStage.npcName}:</strong> <em>${firstStage.npcOpening}</em>` : `🎲 <strong>Prova (${firstStage.statLabel} — CD ${firstStage.dc}):</strong> Descrivi la tua azione e premi <strong>⚔️ ESEGUI</strong>!`
  ];
  pbcState = { active: true, phase: 'stage', round: 1, turnOrder: new Array(), turnIndex: 0, pendingReaction: null, stageIndex: 0, dialogueTurns: 0, rank: rankKey, nextRank: mData.nextRank || null, missionData: mData, playerPos: { x: 3, y: 4 }, obstacles: KONOHA_ARENA_OBSTACLES.map(o => ({ x: o.x, y: o.y, icon: o.type === 'wall' ? '🧱' : '🌲' })), enemies: mData.enemies, effects: new Array(), concentration: null, maintenance: null, thrownKunai: new Array(), playerKunaiAmmo: (player.backpack?.kunai || 0) + 4, logs: introLogs };
  broadcastState();
}

function rollInitiativeOrder(actor) {
  const agiP = (actor.derived?.effStats?.agi || actor.stats?.agi || 5);
  const list = [{ side: 'player', id: actor.id, name: actor.name, init: Math.floor(Math.random() * 20) + 1 + getStatMod(agiP), agi: agiP }];
  (pbcState.enemies || new Array()).filter(e => e.hp > 0).forEach(en => list.push({ side: 'enemy', id: en.id, name: en.name, init: Math.floor(Math.random() * 20) + 1 + getStatMod(en.agi || 5), agi: en.agi || 5 }));
  list.sort((a, b) => (b.init - a.init) || (b.agi - a.agi));
  pbcState.turnOrder = list; pbcState.turnIndex = 0; pbcState.round = 1;
  pbcState.logs.push(`⚡ <strong>Iniziativa (Agilità):</strong> ${list.map(t => `${t.side === 'player' ? '🥷' : '👹'} <strong>${t.name}</strong>`).join(' → ')}`);
}

function checkConcentrationMaintain(unitName, side, dmgTaken) {
  if (side === 'player' && pbcState.concentration) {
    const live = getLiveCombatStats('player');
    const dc = Math.max(10, Math.floor(dmgTaken / 2));
    const tot = Math.floor(Math.random() * 20) + 1 + live.saveCos;
    if (tot >= dc) {
      return `👁️ Nonostante il colpo, <strong>${unitName}</strong> mantiene la concentrazione su <strong>${pbcState.concentration.name}</strong>! <em>(TS: ${tot} vs CD ${dc})</em>`;
    }
    const lost = pbcState.concentration.name;
    pbcState.effects = (pbcState.effects || new Array()).filter(e => e.name !== lost);
    pbcState.concentration = null;
    return `💥 Il colpo spezza la concentrazione: <strong>${unitName}</strong> perde <strong>${lost}</strong>! <em>(TS: ${tot} vs CD ${dc})</em>`;
  }
  if (side === 'enemy') {
    const enConc = (pbcState.effects || new Array()).find(e => e.target === 'enemy' && e.concentration);
    if (enConc) {
      const enObj = (pbcState.enemies || new Array()).find(e => e.id === enConc.targetId);
      const liveEn = getLiveCombatStats('enemy', enObj);
      if (Math.floor(Math.random() * 20) + 1 + (liveEn.saveCos || 0) >= Math.max(10, Math.floor(dmgTaken / 2))) {
        return `👁️ Nonostante il colpo, <strong>${unitName}</strong> mantiene salda la concentrazione su <strong>${enConc.name}</strong>!`;
      }
      pbcState.effects = (pbcState.effects || new Array()).filter(e => e !== enConc);
      return `💥 Il colpo spezza la concentrazione: <strong>${unitName}</strong> perde <strong>${enConc.name}</strong>!`;
    }
  }
  return '';
}

function applyNonStackingStatus(targetSide, targetId, statusId, potency, rounds, dotDmg = 0, extra = {}) {
  if ((pbcState.effects || new Array()).some(e => e.target === targetSide && e.targetId === targetId && e.statusId === statusId)) return false;
  pbcState.effects.push({ target: targetSide, targetId, statusId, potency, rounds, dotDmg, ...extra });
  return true;
}

function getElementMultiplier(atkEl, defEl) {
  const a = (atkEl || '').split(' ').at(0), d = (defEl || '').split(' ').at(0);
  const beats = { Fuoco: 'Vento', Vento: 'Fulmine', Fulmine: 'Terra', Terra: 'Acqua', Acqua: 'Fuoco' };
  return beats[a] === d ? 1.3 : (beats[d] === a ? 0.8 : 1.0);
}

function sendPlayerAction() {
  if (!pbcState.active) return alert("Avvia prima una missione!");
  if (pbcState.pendingReaction) return alert("Scegli prima la tua Reazione!");

  const input = document.getElementById('pbc-action-input'), text = input.value.trim();
  const isDash = Boolean(document.getElementById('dash-mode-check')?.checked);
  const bonusId = isDash ? 'none' : selectedBonusAction;
  const mainId = isDash ? 'none' : selectedMainAction;
  const iId = selectedItemAction;

  const allJ = getAvailableJutsusForPlayer(player);
  const bonusObj = !['none', 'flash_step'].includes(bonusId) ? allJ.find(j => j.id === bonusId) : null;
  const mainObj = (mainId !== 'none' && mainId !== 'basic_atk') ? allJ.find(j => j.id === mainId) : null;
  if (bonusObj && mainObj) return alert("Puoi usare un solo Jutsu per turno!");

  const der = getDerivedStats(player);
  let cost = bonusId === 'flash_step' ? 15 : 0;
  if (bonusObj) cost += bonusObj.utility ? bonusObj.chakra : getJutsuStats(bonusObj, player).finalChakra;
  if (mainObj && pbcState.phase === 'combat') cost += getJutsuStats(mainObj, player).finalChakra;
  if (cost > 0 && der.armorBase?.id === 'outfit_cloak') cost = Math.max(5, cost - 3);
  if (player.chakra < cost) return alert(`Chakra insufficiente! Servono ${cost} CP.`);

  player.chakra -= cost;
  if (bonusObj && pbcState.phase === 'combat') {
    const cd = getJutsuStats(bonusObj, player).finalCd;
    if (cd > 0) myCooldowns[bonusObj.id] = cd + 1;
  }
  if (mainObj && pbcState.phase === 'combat') {
    const cd = getJutsuStats(mainObj, player).finalCd;
    if (cd > 0) myCooldowns[mainObj.id] = cd + 1;
  }

  if (iId !== 'none' && player.backpack?.[iId] > 0) {
    player.backpack[iId]--;
    if (player.backpack[iId] <= 0) delete player.backpack[iId];
    if (iId === 'soldier_pill') player.chakra = Math.min(player.maxChakra, player.chakra + 45);
    if (iId === 'med_salve') player.hp = Math.min(player.maxHp, player.hp + 45);
  }

  const moveTarget = plannedMove ? { ...plannedMove } : null;
  plannedMove = null; selectedBonusAction = 'none'; selectedMainAction = 'none'; selectedItemAction = 'none';
  if (document.getElementById('dash-mode-check')) document.getElementById('dash-mode-check').checked = false;
  savePlayer();
  input.value = '';

  const myId = peer ? peer.id : 'local';
  const meInParty = partyMembers.find(m => m.id === myId);
  if (meInParty) { Object.assign(meInParty, buildMySummary()); meInParty.id = myId; }
  if (isHost) processComboTurnOnHost(myId, text, bonusId, mainId, iId, moveTarget, isDash);
  else if (hostConn && hostConn.open) hostConn.send({ type: 'ACTION', actorId: myId, actionText: text, bonusId, mainId, itemId: iId, moveTarget, isDash });
}

async function processComboTurnOnHost(actorId, actionText, bonusId, mainId, itemId, moveTarget, isDash) {
  const actor = partyMembers.find(m => m.id === actorId) || partyMembers.at(0);
  const der = actor.derived || { speed: 8, atkTai: 2, atkNin: 2, atkGen: 2, defTai: 10, defNin: 10, defGen: 10, weaponDmgBonus: 0, eqWeapons: new Array() };
  const enemies = pbcState.enemies || new Array();
  const allJ = getAvailableJutsusForPlayer(actor);
  const mData = pbcState.missionData;

  if (pbcState.phase === 'stage' && mData) {
    const st = mData.stages.at(pbcState.stageIndex);
    const lower = (actionText || '').toLowerCase();
    const utilObj = bonusId !== 'none' ? allJ.find(j => j.id === bonusId && j.utility) : null;
    pbcState.logs.push(`<strong>🥷 ${actor.name}:</strong> «${actionText || (utilObj ? 'Attivo ' + utilObj.name : 'Proseguo!')}»${utilObj ? ` <em>[🧭 ${utilObj.name}]</em>` : ''}`);
    if (st.type === 'dialogue') {
      const isPersuade = utilObj?.utilityTag === 'deception' || /(persuad|convinc|aiut|ryo|offr|per favore|pace|ragion|fid|promett|diplom|fing|trasform)/.test(lower);
      const isThreat = /(minacc|uccid|attacc|spad|kunai|forza|pagherai|guai)/.test(lower);
      const topic = isThreat ? 'threaten' : (isPersuade ? 'persuade' : 'ask');
      pbcState.dialogueTurns = (pbcState.dialogueTurns || 0) + 1;
      pbcState.logs.push(`🗣️ <strong>${st.npcName}:</strong> <em>${st.npcTopics[topic]}</em>`);
      if (topic === 'persuade' && enemies.at(0)) applyNonStackingStatus('enemy', enemies.at(0).id, 'exposed', 2, 2);
      if (mData.lessonStep || isThreat || pbcState.dialogueTurns >= 2 || /(sì|si|chiaro|capito|pronto|ok|certo|prosegu|avanti)/.test(lower)) advanceMissionStage(actor);
      return broadcastState();
    }
    if (st.type === 'skill_check') {
      const mod = Math.floor((((der.effStats || actor.stats)[st.stat] || 5) - 4) / 2);
      const uBon = utilObj ? (utilObj.utilityBonus || 2) : 0;
      const d20 = Math.floor(Math.random() * 20) + 1;
      const tot = d20 + mod + uBon;
      if (tot >= st.dc) {
        pbcState.logs.push(`🎲 <strong>Prova ${st.statLabel} SUPERATA!</strong> (${tot} vs CD ${st.dc})<br><span style="color:green;">✅ ${st.successText}</span>`);
        if (st.stealthDamage && enemies.at(0)) enemies.at(0).hp = Math.max(15, enemies.at(0).hp - st.stealthDamage);
      } else {
        pbcState.logs.push(`🎲 <strong>Prova ${st.statLabel} FALLITA!</strong> (${tot} vs CD ${st.dc})<br><span style="color:#991b1b;">⚠️ ${st.failText}</span>`);
        if (st.stat === 'cos' || st.stat === 'agi') actor.hp = Math.max(10, actor.hp - 15);
      }
      advanceMissionStage(actor);
      return broadcastState();
    }
  }

  let lines = new Array();
  const aliveBefore = enemies.filter(e => e.hp > 0);
  const bonusObj = !['none', 'flash_step'].includes(bonusId) ? allJ.find(j => j.id === bonusId) : null;
  const mainObj = (mainId !== 'none' && mainId !== 'basic_atk') ? allJ.find(j => j.id === mainId) : null;
  const isBasicAtk = mainId === 'basic_atk';
  const iObj = itemId !== 'none' ? CONSUMABLE_CATALOG.find(i => i.id === itemId) : null;

  if (pbcState.maintenance) {
    const m = pbcState.maintenance, isNara = m.id === 'na_1' && mainObj?.id === 'na_2';
    if ((mainObj && !isNara) || actor.chakra < m.upkeepChakra || m.rounds <= 0) {
      pbcState.effects = (pbcState.effects || new Array()).filter(e => e.maintId !== m.id);
      pbcState.maintenance = null;
      lines.push(`⛓️ Il mantenimento di <strong>${m.name}</strong> termina.`);
    } else {
      actor.chakra -= m.upkeepChakra;
      m.rounds--;
      lines.push(`⛓️ <strong>Mantenimento ${m.name}:</strong> -${m.upkeepChakra} CP (${m.rounds}r rimasti).`);
      if (m.dotDmg > 0) {
        const te = aliveBefore.find(e => e.id === m.targetId);
        if (te) {
          te.hp = Math.max(0, te.hp - m.dotDmg);
          lines.push(`💧 <strong>Soffocamento:</strong> <strong>${te.name}</strong> subisce <strong>-${m.dotDmg} HP</strong>!`);
        }
      }
    }
  }

  if (moveTarget) {
    const stepM = Math.max(Math.abs(moveTarget.x - pbcState.playerPos.x), Math.abs(moveTarget.y - pbcState.playerPos.y)) * CELL_METERS;
    pbcState.playerPos = { x: moveTarget.x, y: moveTarget.y };
    lines.push(`👣 <strong>${actor.name}</strong> si sposta di <strong>${stepM}m</strong>${isDash ? ' <strong>(🏃 SCATTO)</strong>' : ''}.`);
  }
  if (bonusId === 'flash_step') lines.push(`⚡ <strong>Dislocazione Istantanea</strong> (+6m)!`);
  if (iObj?.id === 'smoke_bomb' && aliveBefore.at(0)) {
    const t = aliveBefore.find(e => e.id === selectedTargetId) || aliveBefore.at(0);
    applyNonStackingStatus('enemy', t.id, 'blinded', 2, 2);
    lines.push(`💣 <strong>Bomba Fumogena</strong> → <strong>${t.name}</strong> Accecato!`);
  }
  if (iObj?.id === 'ninja_wire' && aliveBefore.at(0)) {
    const t = aliveBefore.find(e => e.id === selectedTargetId) || aliveBefore.at(0);
    applyNonStackingStatus('enemy', t.id, 'immobilized', 2, 2);
    lines.push(`🕸️ <strong>Filo Ninja</strong> → <strong>${t.name}</strong> Immobile!`);
  }

  if (bonusObj) {
    const jStats = getJutsuStats(bonusObj, actor);
    if (bonusObj.category === 'heal') {
      const hAmt = Math.round(((bonusObj.baseHeal || 20) + (der.effStats?.mnd || 5) * (bonusObj.healMult || 2)) * (jStats.mastery >= 5 ? 1.4 : (jStats.mastery >= 3 ? 1.2 : 1)));
      actor.hp = Math.min(actor.maxHp, actor.hp + hAmt);
      if (bonusObj.cleanse) pbcState.effects = (pbcState.effects || new Array()).filter(e => e.target !== 'player' || !e.statusId);
      lines.push(`💚 <strong>${bonusObj.name}</strong> → <strong>+${hAmt} HP</strong>!`);
    } else {
      if (bonusObj.concentration) {
        if (pbcState.concentration) pbcState.effects = (pbcState.effects || new Array()).filter(e => e.name !== pbcState.concentration.name);
        pbcState.concentration = { id: bonusObj.id, name: bonusObj.name, rounds: jStats.finalDuration };
      }
      pbcState.effects = (pbcState.effects || new Array()).filter(e => e.name !== bonusObj.name);
      pbcState.effects.push({ name: bonusObj.name, target: 'player', stat: bonusObj.bonusStat, potency: jStats.finalBonusVal, rounds: jStats.finalDuration });
      lines.push(`✨ <strong>${bonusObj.name}</strong> attivato! (+${jStats.finalBonusVal}, ${jStats.finalDuration}r)`);
    }
  }

  if ((mainObj || isBasicAtk) && aliveBefore.length > 0) {
    const liveP = getLiveCombatStats('player');
    const primaryTarget = aliveBefore.find(e => e.id === selectedTargetId) || aliveBefore.at(0);
    const dist = getGridDistanceMeters(pbcState.playerPos, primaryTarget);
    const eqWeps = der.eqWeapons || new Array();
    const rawWepR = eqWeps.length > 0 ? Math.max(...eqWeps.map(w => w.maxRange || 2)) : 2;
    const jStats = mainObj ? getJutsuStats(mainObj, actor) : null;
    if (typeof pbcState.playerKunaiAmmo !== 'number') pbcState.playerKunaiAmmo = (player.backpack?.kunai || 0) + 4;
    const effWepR = (rawWepR > 2 && pbcState.playerKunaiAmmo <= 0) ? 2 : rawWepR;
    const maxRange = mainObj ? getEffectiveRangeMeters(jStats.finalRange, liveP.isBlinded) : ((liveP.isBlinded && effWepR > 4) ? 4 : effWepR);
    const isArea = mainObj && (mainObj.targets || '').includes('Area');
    const losOk = dist <= 2 || pbcState.concentration?.id === 'hy_1' || hasClearLineOfSight(pbcState.playerPos, primaryTarget);

    if (dist > maxRange && maxRange > 0) lines.push(`⚠️ <strong>Fuori portata!</strong> Distanza ${dist}m (gittata ${maxRange}m).`);
    else if (!losOk) lines.push(`🚫 <strong>Visuale bloccata!</strong> Un muro copre il bersaglio.`);
    else {
      if (isBasicAtk && dist > 2 && rawWepR > 2) {
        pbcState.playerKunaiAmmo = Math.max(0, pbcState.playerKunaiAmmo - 1);
        if (player.backpack?.kunai > 0) {
          player.backpack.kunai--;
          if (player.backpack.kunai <= 0) delete player.backpack.kunai;
        }
        pbcState.thrownKunai = pbcState.thrownKunai || new Array();
        pbcState.thrownKunai.push({ x: primaryTarget.gx, y: primaryTarget.gy });
        lines.push(`🗡️ Lanci 1 Kunai (rimasti: <strong>${pbcState.playerKunaiAmmo}</strong> — recuperabile a fine scontro).`);
      }
      if (mainObj && mainObj.category === 'debuff') {
        const targets = isArea ? aliveBefore : [primaryTarget], d20 = Math.floor(Math.random() * 20) + 1;
        const roll = (mainObj.type === 'gen' ? liveP.atkGen : liveP.atkNin) + d20;
        targets.forEach(t => {
          const liveT = getLiveCombatStats('enemy', t), tDef = mainObj.type === 'gen' ? liveT.defGen : liveT.defNin;
          if (d20 === 20 || (d20 > 1 && roll >= tDef)) {
            const stId = mainObj.statusId || 'immobilized', stObj = STATUS_CATALOG[stId];
            applyNonStackingStatus('enemy', t.id, stId, jStats.finalPotency, jStats.finalDuration, jStats.finalDotDmg, {
              maintId: mainObj.maintenance ? mainObj.id : null,
              saveStat: mainObj.saveStat || 'cos',
              saveDc: mainObj.type === 'gen' ? liveP.dcGen : liveP.dcNin
            });
            if (mainObj.extraStatusId) {
              applyNonStackingStatus('enemy', t.id, mainObj.extraStatusId, jStats.finalPotency, jStats.finalDuration, 0, { maintId: mainObj.maintenance ? mainObj.id : null });
            }
            if (mainObj.maintenance) {
              applyNonStackingStatus('player', actor.id, 'immobilized', 2, jStats.finalDuration, 0, { maintId: mainObj.id });
              pbcState.maintenance = { id: mainObj.id, name: mainObj.name, targetId: t.id, upkeepChakra: mainObj.upkeepChakra || 8, dotDmg: mainObj.dotDmg || 0, rounds: jStats.finalDuration };
            }
            lines.push(`⛓️ <strong>${mainObj.name}</strong> su <strong>${t.name}</strong> (Tiro ${roll}): applica ${stObj.icon} <strong>${stObj.name}</strong> (${jStats.finalDuration}r)!`);
          } else lines.push(`💨 <strong>${mainObj.name}</strong> su <strong>${t.name}</strong> (Tiro ${roll}): evitato!`);
        });
      } else {
        const atkType = mainObj ? mainObj.type : 'tai';
        const atkStatVal = atkType === 'nin' ? liveP.atkNin : (atkType === 'gen' ? liveP.atkGen : liveP.atkTai);
        const basicAvg = Math.round(5 + ((der.effStats || actor.stats).tai || 5) + (der.weaponDmgBonus || 0));
        const minD = jStats ? jStats.minDmg : Math.max(2, Math.round(basicAvg * 0.85));
        const maxD = jStats ? jStats.maxDmg : Math.max(minD + 2, Math.round(basicAvg * 1.15));
        const baseDmg = Math.floor(Math.random() * (maxD - minD + 1)) + minD;
        const targets = isArea ? aliveBefore : [primaryTarget], d20 = Math.floor(Math.random() * 20) + 1, roll = atkStatVal + d20;
        const techName = mainObj ? `${mainObj.name} (Lv.${jStats.mastery})` : (eqWeps.map(w => w.name).join('+') || 'Attacco Fisico');
        targets.forEach(t => {
          const liveT = getLiveCombatStats('enemy', t);
          let tDef = atkType === 'nin' ? liveT.defNin : (atkType === 'gen' ? liveT.defGen : liveT.defTai), reactMsg = '';
          const enReacts = (t.jutsus || new Array()).filter(j => j.category === 'reaction' && !((t.cooldowns || {})[j.id] > 0) && (t.chakra || 0) >= j.chakra);
          if (!liveT.isParalyzed && !liveT.isImmobile && enReacts.length > 0 && d20 < 20 && roll >= tDef && roll <= tDef + 3) {
            const r = enReacts.at(0); t.chakra -= r.chakra; if (!t.cooldowns) t.cooldowns = {}; t.cooldowns[r.id] = getJutsuCooldown(r) + 1;
            tDef += (r.bonusVal || 2); pbcState.effects.push({ target: 'enemy', targetId: t.id, stat: 'defAll', potency: r.bonusVal || 2, rounds: 1, isReaction: true });
            reactMsg = ` 🔄 <strong>${t.name}</strong> usa Reazione <strong>${r.name}</strong>!`;
          }
          const elMult = atkType === 'nin' ? getElementMultiplier(actor.element, t.element) : 1.0;
          const isCrit = d20 === 20 || (d20 > 1 && roll >= tDef + 7);
          const dmg = (d20 > 1 && roll >= tDef) || d20 === 20 ? Math.max(2, Math.round(baseDmg * elMult * (isCrit ? 1.3 : 1.0) * (18 / (18 + (isCrit ? Math.round(tDef * 0.7) : tDef))))) : 0;
          t.hp = Math.max(0, t.hp - dmg); let exTxt = '';
          if (dmg > 0) {
            const cMsg = checkConcentrationMaintain(t.name, 'enemy', dmg); if (cMsg) exTxt += `<br>${cMsg}`;
            if (mainObj?.statusChance) {
              const stId = mainObj.statusChance, stObj = STATUS_CATALOG[stId];
              const sMod = mainObj.saveStat === 'mnd' ? liveT.saveMnd : liveT.saveCos;
              const dc = atkType === 'gen' ? liveP.dcGen : (atkType === 'tai' ? liveP.dcTai : liveP.dcNin);
              if (Math.floor(Math.random() * 20) + 1 + sMod >= dc) exTxt += ` • 🛡️ <strong>${t.name}</strong> resiste e si salva!`;
              else if (applyNonStackingStatus('enemy', t.id, stId, jStats.finalPotency, jStats.finalDuration, jStats.finalDotDmg)) exTxt += ` • ${stObj.icon} <strong>${stObj.name}</strong> (${jStats.finalDuration}r)!`;
            }
          }
          lines.push(`🎲 <strong>${techName}</strong> su <strong>${t.name}</strong> (Tiro <strong>${roll}</strong>):${reactMsg} <strong>${dmg > 0 ? (isCrit ? 'CRITICO!' : 'A SEGNO!') : 'MANCATO'}</strong> (<strong>-${dmg} HP</strong>)${exTxt}`);
        });
      }
    }
  }

  pbcState.logs.push(`<strong>🥷 ${actor.name}:</strong> ${actionText || 'Agisce'}<div style="background:rgba(0,0,0,0.06);padding:6px 10px;border-radius:6px;font-size:0.85rem;margin-top:4px;">${lines.join('<br>')}</div>`);
  if (checkMissionEnd(actor)) return broadcastState(true);
  runEnemiesTurn(actor);
}

function runEnemiesTurn(actor, resumeData = null) {
  const enemies = (pbcState.enemies || new Array()).filter(e => e.hp > 0);
  const startIdx = resumeData ? resumeData.enemyIdx : 0;
  let enemyLines = resumeData ? resumeData.lines : new Array();

  for (let idx = startIdx; idx < enemies.length; idx++) {
    const en = enemies.at(idx);
    pbcState.effects = (pbcState.effects || new Array()).filter(e => !(e.target === 'enemy' && e.targetId === en.id && e.isReaction));
    Object.keys(en.cooldowns || {}).forEach(k => { en.cooldowns[k]--; if (en.cooldowns[k] <= 0) delete en.cooldowns[k]; });
    let liveEn = getLiveCombatStats('enemy', en);

    const immEff = (pbcState.effects || new Array()).find(e => e.target === 'enemy' && e.targetId === en.id && e.statusId === 'immobilized');
    if (immEff) {
      if (Math.floor(Math.random() * 20) + 1 + (immEff.saveStat === 'mnd' ? liveEn.saveMnd : liveEn.saveCos) >= (immEff.saveDc || 12)) {
        pbcState.effects = (pbcState.effects || new Array()).filter(e => !(e.target === 'enemy' && e.targetId === en.id));
        if (immEff.maintId && pbcState.maintenance?.id === immEff.maintId) {
          pbcState.effects = (pbcState.effects || new Array()).filter(e => e.maintId !== immEff.maintId);
          pbcState.maintenance = null;
        }
        enemyLines.push(`💪 Con uno sforzo sovrumano, <strong>${en.name}</strong> spezza la presa e si libera!`);
        liveEn = getLiveCombatStats('enemy', en);
      } else { enemyLines.push(`⛓️ <strong>${en.name}</strong> resta <strong>Immobile</strong>!`); continue; }
    }

    if (resumeData && resumeData.enemyIdx === idx) {
      resolveEnemyAttackHit(actor, en, resumeData.attackInfo, resumeData.chosenReactId, enemyLines);
      resumeData = null;
      if (actor.hp <= 0) break;
      continue;
    }

    if (typeof en.kunaiAmmo !== 'number') en.kunaiAmmo = 2;
    const curDist = getGridDistanceMeters(pbcState.playerPos, en);
    const eSteps = Math.max(0, Math.floor(liveEn.speed / CELL_METERS));
    const usable = (en.jutsus || new Array()).filter(j => !((en.cooldowns || {})[j.id] > 0) && (en.chakra || 0) >= (j.chakra || 15));
    const bList = usable.filter(j => ['buff', 'heal'].includes(j.category));
    let usedBonus = false;
    if (bList.length > 0 && Math.random() < 0.45) {
      const bJ = bList.at(0); en.chakra -= (bJ.chakra || 15);
      if (!en.cooldowns) en.cooldowns = {};
      en.cooldowns[bJ.id] = getJutsuCooldown(bJ) + 1;
      usedBonus = true;
      if (bJ.category === 'heal') { en.hp = Math.min(en.maxHp, en.hp + 25); enemyLines.push(`👹 <strong>${en.name}</strong> usa <strong>${bJ.name}</strong> e si cura!`); }
      else {
        pbcState.effects.push({ target: 'enemy', targetId: en.id, name: bJ.name, stat: bJ.bonusStat, potency: bJ.bonusVal || 2, rounds: bJ.duration || 3, concentration: Boolean(bJ.concentration) });
        enemyLines.push(`👹 <strong>${en.name}</strong> attiva <strong>${bJ.name}</strong>!`);
      }
    }

    const mPool = usedBonus ? new Array() : usable.filter(j => j.category === 'damage' || j.category === 'debuff');
    const chosenJ = (mPool.length > 0 && Math.random() < 0.72) ? mPool.at(Math.floor(Math.random() * mPool.length)) : null;
    const canThrow = !chosenJ && (en.weapon?.maxRange || 2) > 2 && en.kunaiAmmo > 0;
    const desR = chosenJ ? getEffectiveRangeMeters(chosenJ.range, liveEn.isBlinded) : (canThrow ? getEffectiveRangeMeters(`${en.weapon.maxRange}m`, liveEn.isBlinded) : 2);

    let movedSteps = 0;
    if (eSteps > 0 && curDist > Math.max(2, desR)) {
      for (let s = 0; s < eSteps; s++) {
        if (getGridDistanceMeters(pbcState.playerPos, en) <= Math.max(2, desR)) break;
        const dx = Math.sign(pbcState.playerPos.x - en.gx), dy = Math.sign(pbcState.playerPos.y - en.gy);
        const candidates = [{ x: en.gx + dx, y: en.gy + dy }, { x: en.gx + dx, y: en.gy }, { x: en.gx, y: en.gy + dy }];
        const nextCell = candidates.find(c =>
          c.x >= 0 && c.x < GRID_COLS && c.y >= 0 && c.y < GRID_ROWS &&
          !(c.x === pbcState.playerPos.x && c.y === pbcState.playerPos.y) &&
          !(pbcState.obstacles || new Array()).some(o => o.x === c.x && o.y === c.y) &&
          !enemies.some(other => other.id !== en.id && other.gx === c.x && other.gy === c.y)
        );
        if (!nextCell) break;
        en.gx = nextCell.x; en.gy = nextCell.y; movedSteps++;
      }
    }
    if (movedSteps > 0) enemyLines.push(`👣 <strong>${en.name}</strong> avanza di <strong>${movedSteps * CELL_METERS}m</strong> (distanza: <strong>${getGridDistanceMeters(pbcState.playerPos, en)}m</strong>).`);

    const newDist = getGridDistanceMeters(pbcState.playerPos, en);
    if (chosenJ) {
      en.chakra -= (chosenJ.chakra || 15);
      if (!en.cooldowns) en.cooldowns = {};
      en.cooldowns[chosenJ.id] = getJutsuCooldown(chosenJ) + 1;
    } else if (newDist > 2 && canThrow) {
      en.kunaiAmmo--;
      pbcState.thrownKunai = pbcState.thrownKunai || new Array();
      pbcState.thrownKunai.push({ x: pbcState.playerPos.x, y: pbcState.playerPos.y });
      enemyLines.push(`🗡️ <strong>${en.name}</strong> lancia un Kunai (rimasti: ${en.kunaiAmmo})!`);
    }

    if (newDist > Math.max(2, desR)) { if (movedSteps === 0) enemyLines.push(`👹 <strong>${en.name}</strong> cerca un varco.`); continue; }
    const atkName = chosenJ ? chosenJ.name : (en.weapon ? en.weapon.name : 'Attacco Fisico');
    const liveP = getLiveCombatStats('player'), allJ = getAvailableJutsusForPlayer(player);
    const readyR = player.jutsus.map(id => allJ.find(j => j.id === id)).filter(j => j && j.category === 'reaction' && !(myCooldowns[j.id] > 0) && actor.chakra >= getJutsuStats(j, player).finalChakra);
    if (!liveP.isParalyzed && !liveP.isImmobile && readyR.length > 0 && actor.hp > 0) {
      pbcState.pendingReaction = { enemyIdx: idx, enemyName: en.name, attackName: atkName, attackInfo: { chosenJ, atkName }, lines: enemyLines, actorId: actor.id };
      return broadcastState(false);
    }
    resolveEnemyAttackHit(actor, en, { chosenJ, atkName }, 'none', enemyLines);
    if (actor.hp <= 0) break;
  }
  finishEnemiesTurn(actor, enemyLines);
}

function resolvePendingReaction(chosenReactId) {
  const pr = pbcState.pendingReaction; if (!pr) return;
  pbcState.pendingReaction = null;
  runEnemiesTurn(partyMembers.find(m => m.id === pr.actorId) || partyMembers.at(0), { enemyIdx: pr.enemyIdx, attackInfo: pr.attackInfo, chosenReactId, lines: pr.lines });
}

function resolveEnemyAttackHit(actor, en, attackInfo, chosenReactId, enemyLines) {
  const { chosenJ, atkName } = attackInfo, liveEn = getLiveCombatStats('enemy', en);
  let liveP = getLiveCombatStats('player'), reactNote = '';
  if (chosenReactId && chosenReactId !== 'none') {
    const rObj = getAvailableJutsusForPlayer(player).find(j => j.id === chosenReactId);
    if (rObj) {
      const rInfo = getJutsuStats(rObj, player);
      actor.chakra = Math.max(0, actor.chakra - rInfo.finalChakra);
      myCooldowns[rObj.id] = rInfo.finalCd + 1;
      pbcState.effects.push({ target: 'player', name: rObj.name, stat: 'defAll', potency: rInfo.finalBonusVal, rounds: 1, isReaction: true });
      liveP = getLiveCombatStats('player');
      reactNote = ` 🔄 <strong>${actor.name}</strong> attiva <strong>${rObj.name}</strong> (+${rInfo.finalBonusVal} Difesa)!`;
    }
  }
  const atkType = chosenJ ? chosenJ.type : 'tai', eD20 = Math.floor(Math.random() * 20) + 1;
  const eRoll = (atkType === 'nin' ? liveEn.atkNin : (atkType === 'gen' ? liveEn.atkGen : liveEn.atkTai)) + eD20;
  const pDef = atkType === 'nin' ? liveP.defNin : (atkType === 'gen' ? liveP.defGen : liveP.defTai);
  if (eD20 === 20 || (eD20 > 1 && eRoll >= pDef)) {
    if (chosenJ && chosenJ.category === 'debuff') {
      const stId = chosenJ.statusId || 'exposed', stObj = STATUS_CATALOG[stId];
      const sMod = chosenJ.saveStat === 'mnd' ? liveP.saveMnd : liveP.saveCos;
      const dc = atkType === 'gen' ? liveEn.dcGen : liveEn.dcNin;
      const sTot = Math.floor(Math.random() * 20) + 1 + sMod;
      if (sTot >= dc) enemyLines.push(`👹 <strong>${en.name}</strong> usa <strong>${atkName}</strong>:${reactNote} 🛡️ <strong>${actor.name}</strong> resiste e si salva! <em>(TS: ${sTot} vs CD ${dc})</em>`);
      else { applyNonStackingStatus('player', actor.id, stId, 2, chosenJ.duration || 2); enemyLines.push(`👹 <strong>${en.name}</strong> colpisce con <strong>${atkName}</strong>:${reactNote} ${stObj.icon} <strong>${actor.name}</strong> subisce <strong>${stObj.name}</strong>!`); }
    } else {
      const dmg = Math.max(4, Math.round((chosenJ ? en.atk * 1.25 : en.atk) * (eD20 === 20 ? 1.25 : 1.0) * (18 / (18 + pDef))));
      actor.hp = Math.max(0, actor.hp - dmg);
      const cMsg = checkConcentrationMaintain(actor.name, 'player', dmg);
      enemyLines.push(`👹 <strong>${en.name}</strong> attacca con <strong>${atkName}</strong>:${reactNote} <strong>COLPITO! (-${dmg} HP)</strong>${cMsg ? '<br>' + cMsg : ''}`);
    }
  } else enemyLines.push(`👹 <strong>${en.name}</strong> attacca con <strong>${atkName}</strong>:${reactNote} <strong>SCHIVATO!</strong>`);
}

function finishEnemiesTurn(actor, enemyLines) {
  (pbcState.effects || new Array()).filter(e => e.statusId === 'burned').forEach(b => {
    const dot = b.dotDmg || 8;
    if (b.target === 'enemy') { const en = (pbcState.enemies || new Array()).find(x => x.id === b.targetId && x.hp > 0); if (en) { en.hp = Math.max(0, en.hp - dot); enemyLines.push(`🔥 <strong>Ustione:</strong> <strong>${en.name}</strong> subisce <strong>-${dot} HP</strong>!`); } }
    else if (b.target === 'player' && actor.hp > 0) { actor.hp = Math.max(0, actor.hp - dot); enemyLines.push(`🔥 <strong>Ustione:</strong> <strong>${actor.name}</strong> subisce <strong>-${dot} HP</strong>!`); }
  });
  pbcState.effects = (pbcState.effects || new Array()).filter(e => !e.isReaction).map(e => ({ ...e, rounds: e.rounds - 1 })).filter(e => e.rounds > 0);
  if (pbcState.concentration) { pbcState.concentration.rounds--; if (pbcState.concentration.rounds <= 0) { enemyLines.push(`⏳ Concentrazione su <strong>${pbcState.concentration.name}</strong> terminata.`); pbcState.concentration = null; } }
  pbcState.round = (pbcState.round || 1) + 1;
  if (enemyLines.length > 0) pbcState.logs.push(`<div style="background:rgba(153,27,27,0.08);border-left:3px solid #991b1b;padding:6px 10px;border-radius:6px;font-size:0.85rem;">${enemyLines.join('<br>')}</div>`);
  checkMissionEnd(actor); broadcastState(true);
}

function advanceMissionStage(actor) {
  const mData = pbcState.missionData; pbcState.stageIndex++; pbcState.dialogueTurns = 0;
  if (pbcState.stageIndex < mData.stages.length) {
    const nextSt = mData.stages.at(pbcState.stageIndex);
    pbcState.logs.push(`<strong>🗺️ Tappa ${pbcState.stageIndex + 1} — ${nextSt.location}:</strong><br>${nextSt.desc}`);
    pbcState.logs.push(nextSt.type === 'dialogue' ? `🗣️ <strong>${nextSt.npcName}:</strong> <em>${nextSt.npcOpening}</em>` : `🎲 <strong>Prova (${nextSt.statLabel} — CD ${nextSt.dc}):</strong> Agisci!`);
  } else { pbcState.phase = 'combat'; rollInitiativeOrder(actor); pbcState.logs.push(`<strong>⚔️ SCONTRO FINALE — ${mData.combatLocation}!</strong>`); }
}

function checkMissionEnd(actor) {
  if ((actor ? actor.hp : player.hp) <= 0) {
    pbcState.active = false; pbcState.concentration = null; pbcState.maintenance = null; pbcState.pendingReaction = null; pbcState.phase = 'failed';
    const fee = Math.floor((player.ryo || 0) * 0.15); player.ryo = Math.max(0, (player.ryo || 0) - fee); player.hp = Math.min(player.maxHp, 15); player.chakra = Math.min(player.maxChakra, 15);
    if (actor) { actor.hp = player.hp; actor.chakra = player.chakra; } savePlayer();
    pbcState.logs.push(`<div style="background:rgba(220,38,38,0.15);border-left:4px solid #dc2626;padding:8px 10px;border-radius:6px;color:#991b1b;"><strong>💀 MISSIONE FALLITA!</strong> Soccorso all'Ospedale (-${fee} Ryo). Clicca su <strong>🏛️ Torna al Villaggio</strong>!</div>`);
    return true;
  }
  if ((pbcState.enemies || new Array()).filter(e => e.hp > 0).length === 0) {
    pbcState.active = false; pbcState.concentration = null; pbcState.maintenance = null; pbcState.pendingReaction = null;
    const mData = pbcState.missionData || {}, ryoWon = mData.rewardRyo || 95, expWon = mData.rewardExp || 65;
    player.ryo += ryoWon;
    const recoveredKunai = (pbcState.thrownKunai || new Array()).length;
    if (recoveredKunai > 0) { player.backpack = player.backpack || {}; player.backpack.kunai = (player.backpack.kunai || 0) + recoveredKunai; pbcState.thrownKunai = new Array(); }
    if (pbcState.nextRank) { player.rank = pbcState.nextRank; player.freePoints = (player.freePoints || 0) + 1; }
    if (mData.lessonStep) {
      player.academyProgress = Math.max(player.academyProgress || 0, mData.lessonStep);
      (mData.freeJutsus || new Array()).forEach(jId => { if (!player.jutsus.includes(jId)) player.jutsus.push(jId); if (!player.jutsuLevels) player.jutsuLevels = {}; player.jutsuLevels[jId] = 1; });
      if (mData.freeComp && !(player.competences || new Array()).includes(mData.freeComp)) player.competences.push(mData.freeComp);
      if (mData.bonusStatPoint) player.freePoints = (player.freePoints || 0) + mData.bonusStatPoint;
    }
    const leveledUp = (typeof gainExp === 'function') ? gainExp(expWon) : false; savePlayer();
    pbcState.logs.push(`<strong style="color:green;">🏆 OBBIETTIVO RAGGIUNTO! +${ryoWon} Ryo e +${expWon} EXP!${recoveredKunai > 0 ? ` 🗡️ Recuperati ${recoveredKunai} Kunai!` : ''}${leveledUp ? ' 🎉 LEVEL UP!' : ''}<br>Clicca su <strong>🏛️ Torna al Villaggio</strong>!</strong>`);
    return true;
  }
  return false;
}

async function callGeminiMaster(apiKey, prompt) {
  const res = await fetch("https://googleapis.com" + apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
  const data = await res.json();
  return JSON.parse(data.candidates.at(0).content.parts.at(0).text.replace(/```json|```/g, '').trim());
}

setTimeout(() => { if (player) initSoloParty(); }, 300);
