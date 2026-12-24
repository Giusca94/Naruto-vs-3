let peer = null;
let isHost = true;
let hostConn = null;
let clientConns = [];
let partyMembers = [];
let myCooldowns = {};
let plannedMove = null;
let dofusTacticalMode = false;

const GRID_COLS = 14;
const GRID_ROWS = 10;
const CELL_METERS = 2;

let pbcState = {
  active: false,
  phase: 'stage',
  stageIndex: 0,
  dialogueTurns: 0,
  rank: 'D',
  nextRank: null,
  missionData: null,
  playerPos: { x: 3, y: 4 },
  obstacles: [],
  enemies: [],
  effects: [],
  thrownKunai: [],
  logs: []
};

function buildMySummary() {
  const der = getDerivedStats(player);
  return {
    id: peer ? peer.id : 'local',
    name: player.name,
    rank: player.rank || 'Genin',
    level: player.level,
    village: player.village,
    clanName: player.clanName || 'Nessun Clan',
    element: player.element,
    hp: player.hp,
    maxHp: player.maxHp,
    chakra: player.chakra,
    maxChakra: player.maxChakra,
    stats: player.stats,
    derived: der,
    jutsus: player.jutsus || [],
    jutsuLevels: player.jutsuLevels || {},
    competences: player.competences || [],
    backpack: player.backpack || {},
    equipped: player.equipped || {}
  };
}

function initSoloParty() {
  if (!player) return;
  partyMembers = [buildMySummary()];
  renderPartyBar();
  refreshActionMenus();
  refreshMissionButtons();
}

function createRoom() {
  if (typeof Peer === 'undefined') return alert("Libreria PeerJS non caricata!");
  const roomCode = 'KONOHA-' + Math.floor(1000 + Math.random() * 9000);
  peer = new Peer(roomCode);
  isHost = true;
  clientConns = [];

  peer.on('open', (id) => {
    document.getElementById('room-status').innerText = `👑 Stanza creata! Codice per gli amici: ${id}`;
    initSoloParty();
  });

  peer.on('connection', (conn) => {
    clientConns.push(conn);
    conn.on('data', (msg) => handleHostReceive(conn, msg));
    conn.on('close', () => {
      clientConns = clientConns.filter(c => c !== conn);
      partyMembers = partyMembers.filter(m => m.id !== conn.peer);
      broadcastState();
    });
  });
}

function joinRoom() {
  const code = document.getElementById('join-code').value.trim().toUpperCase();
  if (!code) return alert("Inserisci il codice stanza del tuo amico!");
  if (typeof Peer === 'undefined') return alert("Libreria PeerJS non caricata!");

  peer = new Peer();
  isHost = false;

  peer.on('open', () => {
    hostConn = peer.connect(code);
    hostConn.on('open', () => {
      document.getElementById('room-status').innerText = `🤝 Connesso alla stanza ${code}!`;
      document.getElementById('mission-starters').classList.add('hidden');
      hostConn.send({ type: 'JOIN', ninja: buildMySummary() });
    });
    hostConn.on('data', (msg) => {
      if (msg.type === 'SYNC') {
        partyMembers = msg.party;
        pbcState = msg.pbc;
        plannedMove = null;
        applyMyStatsFromParty();
        renderPartyBar();
        renderPbCBoard();
      }
      if (msg.type === 'TICK_CD') {
        tickMyCooldowns();
        refreshActionMenus();
      }
    });
  });
}

const RANK_ORDER = { Genin: 1, Chunin: 2, Jonin: 3, Kage: 4 };

function tickMyCooldowns() {
  Object.keys(myCooldowns).forEach(k => {
    myCooldowns[k]--;
    if (myCooldowns[k] <= 0) delete myCooldowns[k];
  });
}

function applyMyStatsFromParty() {
  const myId = peer ? peer.id : 'local';
  const me = partyMembers.find(m => m.id === myId);
  if (me) {
    player.hp = me.hp;
    player.chakra = me.chakra;
    savePlayer();
  }
}

function broadcastState(tickCd = false) {
  if (tickCd) tickMyCooldowns();
  applyMyStatsFromParty();
  renderPartyBar();
  renderPbCBoard();
  const payload = { type: 'SYNC', party: partyMembers, pbc: pbcState };
  clientConns.forEach(c => {
    if (c.open) {
      if (tickCd) c.send({ type: 'TICK_CD' });
      c.send(payload);
    }
  });
}

function renderPartyBar() {
  const bar = document.getElementById('party-bar');
  if (!bar) return;
  bar.innerHTML = '';
  partyMembers.forEach(m => {
    const div = document.createElement('div');
    div.style.cssText = "background:#fbf4e6; border:2px solid #9c7f54; border-radius:8px; padding:8px 12px; min-width:190px;";
    div.innerHTML = `
      <strong>🥷 ${m.name}</strong> <small>(${m.rank || 'Genin'} Lv.${m.level})</small><br>
      <small>❤️ Vita: ${m.hp}/${m.maxHp} | 🔵 Chakra: ${m.chakra}/${m.maxChakra}</small><br>
      <small>💨 Velocità: ${m.derived?.speed || 8}m | 🛡️ Difesa: ${m.derived?.defTai || 10}/${m.derived?.defNin || 10}/${m.derived?.defGen || 10}</small>
    `;
    bar.appendChild(div);
  });
}

function getGridDistanceMeters(posA, posB) {
  const dx = Math.abs(posA.x - posB.x);
  const dy = Math.abs(posA.y - posB.y);
  return Math.max(2, Math.max(dx, dy) * CELL_METERS);
}

function getMyMaxMoveMeters() {
  if (!player) return 8;
  const der = getDerivedStats(player);
  const isSlowed = (pbcState.effects || []).some(e => e.target === 'player' && e.statusId === 'slowed');
  const isTrapped = (pbcState.effects || []).some(e => e.target === 'player' && e.statusId === 'trapped');
  if (isTrapped) return 0;
  let spd = der.speed + getEffectBonus('speedAndHit');
  if (document.getElementById('use-support-select')?.value === 'flash_step') spd += 6;
  if (isSlowed) spd = Math.max(2, Math.floor(spd / 2));
  const dashBox = document.getElementById('dash-mode-check');
  return (dashBox && dashBox.checked) ? spd * 2 : spd;
}

function onDashToggle() {
  const dashBox = document.getElementById('dash-mode-check');
  const atkSel = document.getElementById('use-attack-select');
  const supSel = document.getElementById('use-support-select');
  if (dashBox && dashBox.checked) {
    if (atkSel) atkSel.value = 'none';
    if (supSel) supSel.value = 'none';
  }
  plannedMove = null;
  renderTacticalGrid();
}

function selectGridCell(x, y) {
  if (pbcState.phase !== 'combat') return;
  const isObs = (pbcState.obstacles || []).some(o => o.x === x && o.y === y);
  const isEnemy = (pbcState.enemies || []).some(e => e.hp > 0 && e.gx === x && e.gy === y);
  if (isObs || isEnemy) return;

  const distM = Math.max(Math.abs(x - pbcState.playerPos.x), Math.abs(y - pbcState.playerPos.y)) * CELL_METERS;
  const maxM = getMyMaxMoveMeters();
  if (distM > maxM) {
    return alert(`Troppo lontano! Puoi muoverti massimo di ${maxM}m (${Math.floor(maxM / CELL_METERS)} caselle). Spunta "🏃 Scatto" o usa "⚡ Dislocazione Istantanea"!`);
  }
  plannedMove = { x, y };
  renderTacticalGrid();
}

function toggleDofusTacticalMode() {
  dofusTacticalMode = !dofusTacticalMode;
  renderTacticalGrid();
}

function getPlayerSprite2DHtml() {
  const look = player?.look || { hairStyle: 'Acconciatura A', hairColor: 'original', outfitStyle: 'Stile A' };
  const head = (typeof getHeadbandFile === 'function') ? getHeadbandFile(player?.village) : 'Copricapo Foglia.png';
  const hairHtml = (typeof renderHairLayerHtml === 'function')
    ? renderHairLayerHtml(look.hairStyle, look.hairColor, 'width:100%; height:100%; object-fit:contain; object-position:bottom center;')
    : '';

  const der = (typeof getDerivedStats === 'function' && player) ? getDerivedStats(player) : { eqWeapons: [] };
  const hasSword = der.eqWeapons.some(w => ['wep_tanto', 'wep_katana', 'wep_raijin', 'wep_kubikiribocho', 'wep_samehada'].includes(w.id));
  const hasThrown = der.eqWeapons.some(w => ['wep_kunai', 'wep_fuma'].includes(w.id));
  const byakugoVal = getEffectBonus('byakugo');
  const auraCss = byakugoVal >= 8
    ? 'drop-shadow(0 0 6px #111827) drop-shadow(0 0 10px #a855f7)'
    : (byakugoVal > 0 ? 'drop-shadow(0 0 7px #c084fc)' : 'drop-shadow(0 2px 3px rgba(0,0,0,0.65))');

  let weaponOverlay = '';
  if (hasSword) {
    weaponOverlay = `<svg viewBox="0 0 24 44" style="position:absolute; right:-4px; bottom:6px; width:16px; height:32px; z-index:4; filter:drop-shadow(0 1px 2px #000);">
      <path d="M16 2 L19 3 L9 32 L6 31 Z" fill="#e5e7eb" stroke="#111827" stroke-width="1.2"/>
      <rect x="4" y="30" width="8" height="2.5" rx="1" transform="rotate(20 8 31)" fill="#ca8a04"/>
      <rect x="4" y="32" width="3" height="8" rx="1" transform="rotate(20 5 35)" fill="#1f2937"/>
    </svg>`;
  } else if (hasThrown) {
    weaponOverlay = `<svg viewBox="0 0 20 20" style="position:absolute; right:-3px; bottom:14px; width:14px; height:14px; z-index:4; filter:drop-shadow(0 1px 2px #000);">
      <polygon points="10,1 14,10 10,13 6,10" fill="#d1d5db" stroke="#111827" stroke-width="1.2"/>
      <circle cx="10" cy="16" r="2.2" fill="none" stroke="#9ca3af" stroke-width="1.4"/>
    </svg>`;
  }

  return `
    <div style="position:relative; width:54px; height:76px; pointer-events:none; animation:spriteIdle 1.8s ease-in-out infinite;">
      <div style="position:absolute; bottom:2px; left:50%; transform:translateX(-50%); width:34px; height:12px; background:rgba(0,0,0,0.45); border-radius:50%;"></div>
      <div style="position:relative; width:100%; height:72px; filter:${auraCss};">
        <img src="Img/${look.outfitStyle}.png" style="position:absolute; inset:0; width:100%; height:100%; object-fit:contain; object-position:bottom center; z-index:1;">
        ${hairHtml}
        <img src="Img/${head}" style="position:absolute; inset:0; width:100%; height:100%; object-fit:contain; object-position:bottom center; z-index:3;">
      </div>
      ${weaponOverlay}
    </div>`;
}

function getEnemySprite2DHtml(en) {
  const pct = Math.max(4, Math.min(100, Math.round((en.hp / Math.max(1, en.maxHp)) * 100)));
  const roleBadges = { Taijutser: '💪', Ninjutser: '🔮', Genjutser: '👁️', Ibrido: '👑' };
  const badge = roleBadges[en.role] || '👑';
  const cloakCol = en.role === 'Ninjutser' ? '#7f1d1d' : (en.role === 'Genjutser' ? '#581c87' : (en.role === 'Ibrido' ? '#991b1b' : '#374151'));
  const weaponSvg = (en.role === 'Taijutser' || en.role === 'Ibrido')
    ? '<path d="M8 34 L2 18 L5 17 L10 33 Z" fill="#e5e7eb" stroke="#111827" stroke-width="1"/>'
    : '<circle cx="6" cy="24" r="3.5" fill="#f97316" opacity="0.9"/>';

  return `
    <div style="position:relative; width:46px; height:66px; pointer-events:none; animation:spriteIdle 2.1s ease-in-out infinite;">
      <div style="position:absolute; bottom:2px; left:50%; transform:translateX(-50%); width:32px; height:11px; background:rgba(0,0,0,0.45); border-radius:50%;"></div>
      <svg viewBox="0 0 40 56" style="position:absolute; bottom:4px; left:3px; width:40px; height:56px; overflow:visible;">
        ${weaponSvg}
        <path d="M12 22 L28 22 L31 42 L23 42 L22 51 L18 51 L17 42 L9 42 Z" fill="${cloakCol}" stroke="#090d16" stroke-width="1.5"/>
        <path d="M13 22 L20 27 L27 22" fill="none" stroke="#ef4444" stroke-width="1.6"/>
        <circle cx="20" cy="13" r="8.5" fill="#e5c7a3" stroke="#090d16" stroke-width="1.5"/>
        <path d="M12 10 Q20 3 28 10 L28 13 L12 13 Z" fill="#1f2937"/>
        <rect x="14" y="10" width="12" height="3.2" rx="1" fill="#9ca3af"/>
        <line x1="16" y1="11.6" x2="24" y2="11.6" stroke="#dc2626" stroke-width="1.2"/>
        <circle cx="17" cy="15.5" r="1.1" fill="#ef4444"/>
        <circle cx="23" cy="15.5" r="1.1" fill="#ef4444"/>
      </svg>
      <div style="position:absolute; top:-4px; right:2px; font-size:0.75rem; filter:drop-shadow(0 1px 2px #000);">${badge}</div>
      <div style="position:absolute; bottom:0px; left:50%; transform:translateX(-50%); width:34px; height:4px; background:#111827; border:1px solid #000; border-radius:3px; overflow:hidden;">
        <div style="width:${pct}%; height:100%; background:#ef4444; transition:width 0.25s ease;"></div>
      </div>
    </div>`;
}

const KONOHA_ARENA_OBSTACLES = [
  { x: 0, y: 0, type: 'wall' }, { x: 1, y: 0, type: 'wall' }, { x: 2, y: 0, type: 'wall' },
  { x: 5, y: 0, type: 'wall' }, { x: 6, y: 0, type: 'wall' }, { x: 7, y: 0, type: 'wall' },
  { x: 12, y: 0, type: 'wall' }, { x: 13, y: 0, type: 'wall' }, { x: 13, y: 1, type: 'wall' },
  { x: 13, y: 2, type: 'wall' }, { x: 13, y: 3, type: 'wall' },
  { x: 0, y: 7, type: 'wall' }, { x: 0, y: 8, type: 'wall' }, { x: 0, y: 9, type: 'wall' },
  { x: 1, y: 9, type: 'wall' }, { x: 2, y: 9, type: 'wall' },
  { x: 8, y: 9, type: 'wall' }, { x: 9, y: 9, type: 'wall' }, { x: 10, y: 9, type: 'wall' },
  { x: 11, y: 9, type: 'wall' }, { x: 12, y: 9, type: 'wall' }, { x: 13, y: 8, type: 'wall' }, { x: 13, y: 9, type: 'wall' },
  { x: 4, y: 2, type: 'cover' },
  { x: 8, y: 7, type: 'cover' },
  { x: 10, y: 6, type: 'cover' }
];

let mapAlign = { ox: 0, oy: 0, scale: 1.0 };
function nudgeMapAlign(dx, dy, ds = 0) {
  mapAlign.ox += dx;
  mapAlign.oy += dy;
  mapAlign.scale = Math.max(0.75, Math.min(1.35, +(mapAlign.scale + ds).toFixed(2)));
  renderTacticalGrid();
}

function renderTacticalGrid() {
  const container = document.getElementById('tactical-grid-box');
  if (!container) return;
  if (pbcState.phase !== 'combat') {
    container.innerHTML = '';
    return;
  }

  pbcState.obstacles = KONOHA_ARENA_OBSTACLES.map(o => ({
    x: o.x, y: o.y, icon: o.type === 'wall' ? '🧱' : '🌲'
  }));

  const maxM = getMyMaxMoveMeters();
  const maxCells = Math.floor(maxM / CELL_METERS);
  const curPos = pbcState.playerPos || { x: 3, y: 4 };
  const aliveEnemies = (pbcState.enemies || []).filter(e => e.hp > 0);

  const halfW = 31 * mapAlign.scale;
  const halfH = 18 * mapAlign.scale;
  const originX = 415 + mapAlign.ox;
  const originY = 105 + mapAlign.oy;

  const isoX = (gx, gy) => originX + (gx - gy) * halfW;
  const isoY = (gx, gy) => originY + (gx + gy) * halfH;

  const viewW = 920;
  const viewH = 518;

  let html = `<style>
    @keyframes dashFlow { to { stroke-dashoffset: -16; } }
    @keyframes spriteIdle { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-2.5px); } }
    .iso-cell-hover:hover { fill: rgba(250, 204, 21, 0.35) !important; stroke: #fde047 !important; stroke-width: 1.5 !important; }
  </style>`;

  html += `<div style="margin-bottom:6px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:0.82rem; background:#2b231a; color:#f3efe6; padding:6px 10px; border-radius:6px;">
    <span>🏯 <strong>Cortile d'Addestramento</strong> — Passo: <strong>${maxM}m (${maxCells} caselle)</strong></span>
    <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
      <button type="button" onclick="toggleDofusTacticalMode()" style="padding:3px 7px; font-size:0.78rem; background:${dofusTacticalMode ? '#2563eb' : '#4b5563'};">
        ${dofusTacticalMode ? '🖼️ Mostra Mappa' : '👁️ Griglia Tattica'}
      </button>
      <span title="Allinea griglia" style="background:#3f3529; padding:2px 6px; border-radius:4px; font-size:0.75rem;">
        Griglia:
        <button type="button" onclick="nudgeMapAlign(-4,0)" style="padding:1px 5px; font-size:0.75rem;">◀</button>
        <button type="button" onclick="nudgeMapAlign(4,0)" style="padding:1px 5px; font-size:0.75rem;">▶</button>
        <button type="button" onclick="nudgeMapAlign(0,-4)" style="padding:1px 5px; font-size:0.75rem;">▲</button>
        <button type="button" onclick="nudgeMapAlign(0,4)" style="padding:1px 5px; font-size:0.75rem;">▼</button>
        <button type="button" onclick="nudgeMapAlign(0,0,-0.03)" style="padding:1px 5px; font-size:0.75rem;">-</button>
        <button type="button" onclick="nudgeMapAlign(0,0,0.03)" style="padding:1px 5px; font-size:0.75rem;">+</button>
      </span>
      <label style="display:inline-flex; align-items:center; gap:4px; margin:0; cursor:pointer; background:#991b1b; color:#fff; padding:3px 8px; border-radius:5px; font-weight:bold;">
        <input type="checkbox" id="dash-mode-check" onchange="onDashToggle()" ${document.getElementById('dash-mode-check')?.checked ? 'checked' : ''} style="width:auto; margin:0;">
        🏃 Scatto (Vel. ×2)
      </label>
    </div>
  </div>`;

  html += `<div style="position:relative; width:100%; overflow-x:auto; border-radius:10px; border:3px solid #4a3825; background:#1c1917; display:flex; justify-content:center;">`;
  html += `<div style="position:relative; width:${viewW}px; height:${viewH}px; flex-shrink:0; background-image:url('Img/arena_konoha.png'); background-size:100% 100%; background-repeat:no-repeat;">`;

  if (dofusTacticalMode) {
    html += `<div style="position:absolute; inset:0; background:rgba(24,28,36,0.82); z-index:0;"></div>`;
  }

  let svgTiles = `<svg viewBox="0 0 ${viewW} ${viewH}" style="position:absolute; inset:0; width:100%; height:100%; z-index:1;">`;

  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const cx = isoX(x, y);
      const cy = isoY(x, y);
      const obs = KONOHA_ARENA_OBSTACLES.find(o => o.x === x && o.y === y);
      const enemy = aliveEnemies.find(e => e.gx === x && e.gy === y);
      const isPlayerHere = curPos.x === x && curPos.y === y;
      const isPlanned = plannedMove && plannedMove.x === x && plannedMove.y === y;
      const stepDist = Math.max(Math.abs(x - curPos.x), Math.abs(y - curPos.y));
      const inRange = !obs && !enemy && !isPlayerHere && stepDist <= maxCells;

      let fill = 'rgba(255,255,255,0.01)';
      let stroke = dofusTacticalMode ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.08)';
      let strokeW = '0.8';

      if (obs && dofusTacticalMode) {
        fill = obs.type === 'wall' ? 'rgba(15,23,42,0.85)' : 'rgba(22,101,52,0.65)';
        stroke = '#94a3b8';
      } else if (isPlayerHere) {
        fill = 'rgba(37, 99, 235, 0.42)'; stroke = '#60a5fa'; strokeW = '1.6';
      } else if (enemy) {
        fill = 'rgba(220, 38, 38, 0.42)'; stroke = '#f87171'; strokeW = '1.6';
      } else if (isPlanned) {
        fill = 'rgba(34, 197, 94, 0.50)'; stroke = '#fde047'; strokeW = '2';
      } else if (inRange) {
        fill = 'rgba(132, 204, 22, 0.24)'; stroke = 'rgba(254, 240, 138, 0.65)'; strokeW = '1';
      }

      const pts = `${cx},${cy - halfH} ${cx + halfW},${cy} ${cx},${cy + halfH} ${cx - halfW},${cy}`;
      const clickAttr = inRange ? `onclick="selectGridCell(${x}, ${y})" class="iso-cell-hover" style="cursor:pointer;"` : '';
      svgTiles += `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" ${clickAttr} />`;
    }
  }

  if (plannedMove) {
    const x1 = isoX(curPos.x, curPos.y);
    const y1 = isoY(curPos.x, curPos.y);
    const x2 = isoX(plannedMove.x, plannedMove.y);
    const y2 = isoY(plannedMove.x, plannedMove.y);
    svgTiles += `
      <defs>
        <marker id="isoArrowHead" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
          <polygon points="0,0 6,3 0,6" fill="#fde047" stroke="#713f12" stroke-width="0.6" />
        </marker>
      </defs>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#14532d" stroke-width="4" stroke-linecap="round" opacity="0.75" />
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fde047" stroke-width="2.4" stroke-dasharray="5,4" stroke-linecap="round" marker-end="url(#isoArrowHead)" style="animation:dashFlow 0.7s linear infinite;" />`;
  }

  svgTiles += `</svg>`;
  html += svgTiles;

  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const cx = isoX(x, y);
      const cy = isoY(x, y);
      const zDepth = 10 + x + y;
      const enemy = aliveEnemies.find(e => e.gx === x && e.gy === y);
      const isPlayerHere = curPos.x === x && curPos.y === y;
      const isPlanned = plannedMove && plannedMove.x === x && plannedMove.y === y;

      if (enemy) {
        html += `<div title="${enemy.name} [${enemy.role}]" style="position:absolute; left:${cx}px; top:${cy}px; transform:translate(-50%, -86%); z-index:${zDepth}; pointer-events:none;">${getEnemySprite2DHtml(enemy)}</div>`;
      } else if (isPlayerHere) {
        html += `<div title="${player?.name || 'Tu'}" style="position:absolute; left:${cx}px; top:${cy}px; transform:translate(-50%, -86%); z-index:${zDepth}; pointer-events:none;">${getPlayerSprite2DHtml()}</div>`;
      } else if (isPlanned) {
        const moveMeters = Math.max(Math.abs(plannedMove.x - curPos.x), Math.abs(plannedMove.y - curPos.y)) * CELL_METERS;
        html += `<div style="position:absolute; left:${cx}px; top:${cy - 6}px; transform:translate(-50%, -50%); background:#14532d; color:#fde047; border:1px solid #fde047; font-size:0.72rem; font-weight:bold; padding:1px 6px; border-radius:4px; z-index:99; pointer-events:none; box-shadow:0 2px 4px rgba(0,0,0,0.6);">${moveMeters}m</div>`;
      }
    }
  }

  html += `</div></div>`;
  container.innerHTML = html;
}

function hasAdjacentCover(pos) {
  if (!pos || !pbcState.obstacles) return false;
  return pbcState.obstacles.some(o => Math.abs(o.x - pos.x) <= 1 && Math.abs(o.y - pos.y) <= 1);
}

function refreshActionMenus() {
  if (!player) return;
  const supSel = document.getElementById('use-support-select');
  const atkSel = document.getElementById('use-attack-select');
  const iSel = document.getElementById('use-item-select');
  if (!supSel || !atkSel || !iSel) return;

  const allJutsus = getAvailableJutsusForPlayer(player);
  const der = getDerivedStats(player);

  supSel.innerHTML = `<option value="none">-- Nessun Supporto --</option>
    <option value="flash_step">⚡ Dislocazione Istantanea / Shunshin (-15 Chakra | +6m Movimento extra)</option>`;

  player.jutsus.forEach(jId => {
    const j = allJutsus.find(item => item.id === jId);
    if (j && j.category !== 'damage') {
      const info = getJutsuStats(j, player);
      const cdLeft = myCooldowns[j.id] || 0;
      const dis = cdLeft > 0 ? 'disabled' : '';
      const label = cdLeft > 0
        ? `⏳ ${j.name} (Ricarica: ${cdLeft} round)`
        : `${j.name} Lv.${info.mastery} (-${info.finalChakra} Chakra | ${j.formulaText})`;
      supSel.innerHTML += `<option value="${j.id}" ${dis}>${label}</option>`;
    }
  });

  const wNames = der.eqWeapons.length > 0 ? der.eqWeapons.map(w => w.name).join(' + ') : 'Mani Nude';
  const wMaxRange = der.eqWeapons.length > 0 ? Math.max(...der.eqWeapons.map(w => w.maxRange || 2)) : 2;
  atkSel.innerHTML = `<option value="none">-- Nessun Attacco --</option><option value="basic_atk">🗡️ ${wNames} (0 Chakra, max ${wMaxRange}m)</option>`;

  player.jutsus.forEach(jId => {
    const j = allJutsus.find(item => item.id === jId);
    if (j && j.category === 'damage') {
      const info = getJutsuStats(j, player);
      const cdLeft = myCooldowns[j.id] || 0;
      const dis = cdLeft > 0 ? 'disabled' : '';
      const label = cdLeft > 0
        ? `⏳ ${j.name} (Ricarica: ${cdLeft} round)`
        : `${j.name} Lv.${info.mastery} (-${info.finalChakra} Chakra | Danno ${info.minDmg}-${info.maxDmg} | ${j.range})`;
      atkSel.innerHTML += `<option value="${j.id}" data-is-jutsu="1" ${dis}>${label}</option>`;
    }
  });

  iSel.innerHTML = `<option value="none">-- Nessun Oggetto nello Zaino --</option>`;
  if (player.backpack) {
    Object.keys(player.backpack).forEach(k => {
      if (player.backpack[k] > 0) {
        const obj = CONSUMABLE_CATALOG.find(i => i.id === k);
        if (obj) iSel.innerHTML += `<option value="${obj.id}">${obj.name} (x${player.backpack[k]})</option>`;
      }
    });
  }
  onSupportSelectChange();
}

function onSupportSelectChange() {
  const supSel = document.getElementById('use-support-select');
  const atkSel = document.getElementById('use-attack-select');
  if (!supSel || !atkSel) return;

  const hasJutsuSupport = supSel.value !== 'none' && supSel.value !== 'flash_step';
  Array.from(atkSel.options).forEach(opt => {
    if (opt.dataset.isJutsu === '1') {
      const jId = opt.value;
      const cdLeft = myCooldowns[jId] || 0;
      opt.disabled = hasJutsuSupport || cdLeft > 0;
    }
  });

  const chosenOpt = atkSel.options[atkSel.selectedIndex];
  if (hasJutsuSupport && chosenOpt && chosenOpt.dataset.isJutsu === '1') {
    atkSel.value = 'basic_atk';
  }
  renderTacticalGrid();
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
    const btn = document.getElementById('btn-miss-' + rKey);
    const rule = (typeof MISSION_RANK_RULES !== 'undefined') ? MISSION_RANK_RULES[rKey] : null;
    if (btn && rule) {
      const reqVal = RANK_ORDER[rule.reqRank] || 1;
      btn.disabled = curRankVal < reqVal || player.level < rule.minLvl;
    }
  });
  const examBtn = document.getElementById('btn-exam');
  if (examBtn) {
    const examKey = getNextExamKey();
    if (examKey && MISSION_RANK_RULES[examKey]) {
      examBtn.style.display = 'inline-block';
      examBtn.innerText = MISSION_RANK_RULES[examKey].label;
    } else {
      examBtn.style.display = 'none';
    }
  }
}

function startPromotionExam() {
  const examKey = getNextExamKey();
  if (!examKey) return alert("Non hai ancora i requisiti di livello per un esame di promozione!");
  startPbCMission(examKey);
}

function hasClearLineOfSight(posA, posB) {
  const walls = (pbcState.obstacles || []).filter(o => o.icon === '🧱');
  if (walls.length === 0) return true;

  const steps = Math.max(Math.abs(posB.x - posA.x), Math.abs(posB.y - posA.y));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const cx = Math.round(posA.x + (posB.x - posA.x) * t);
    const cy = Math.round(posA.y + (posB.y - posA.y) * t);
    if (walls.some(w => w.x === cx && w.y === cy)) return false;
  }
  return true;
}

function handleHostReceive(conn, msg) {
  if (msg.type === 'JOIN') {
    msg.ninja.id = conn.peer;
    partyMembers = partyMembers.filter(m => m.id !== conn.peer);
    partyMembers.push(msg.ninja);
    pbcState.logs.push(`<em>✨ ${msg.ninja.name} (${msg.ninja.clanName}) si è unito alla squadra!</em>`);
    broadcastState();
  } else if (msg.type === 'ACTION') {
    processComboTurnOnHost(msg.actorId, msg.actionText, msg.supId, msg.atkId, msg.itemId, msg.moveTarget, msg.isDash);
  }
}

function returnToVillageFromMission() {
  pbcState.active = false;
  pbcState.logs = [];
  plannedMove = null;
  document.getElementById('pbc-area')?.classList.add('hidden');
  document.getElementById('village-hub-header')?.classList.remove('hidden');
  document.querySelector('.tabs')?.classList.remove('hidden');
  document.querySelector('.char-info-card')?.classList.remove('hidden');

  const leftCol = document.querySelector('#game-screen .left-hero-col');
  const gameLayout = document.querySelector('#game-screen .game-layout');
  if (leftCol) leftCol.classList.remove('hidden');
  if (gameLayout) gameLayout.style.gridTemplateColumns = '';

  refreshMissionButtons();
  if (typeof renderJutsuShop === 'function') renderJutsuShop();
  if (typeof renderInventoryPanel === 'function') renderInventoryPanel();
}

function renderPbCBoard() {
  const area = document.getElementById('pbc-area');
  if (!area) return;

  const leftCol = document.querySelector('#game-screen .left-hero-col');
  const gameLayout = document.querySelector('#game-screen .game-layout');
  const inMissionView = pbcState.active || pbcState.logs.length > 0;

  if (inMissionView) {
    area.classList.remove('hidden');
    document.getElementById('village-hub-header')?.classList.add('hidden');
    document.querySelector('.tabs')?.classList.add('hidden');
    document.querySelector('.char-info-card')?.classList.add('hidden');
    if (leftCol) leftCol.classList.add('hidden');
    if (gameLayout) gameLayout.style.gridTemplateColumns = '1fr';
  } else {
    area.classList.add('hidden');
    document.getElementById('village-hub-header')?.classList.remove('hidden');
    document.querySelector('.tabs')?.classList.remove('hidden');
    document.querySelector('.char-info-card')?.classList.remove('hidden');
    if (leftCol) leftCol.classList.remove('hidden');
    if (gameLayout) gameLayout.style.gridTemplateColumns = '';
    return;
  }

  const returnBtn = document.getElementById('btn-return-village');
  const controlsBox = document.getElementById('mission-controls-box');
  if (returnBtn) returnBtn.classList.toggle('hidden', pbcState.active);
  if (controlsBox) controlsBox.classList.toggle('hidden', !pbcState.active);

  const splitLayout = document.getElementById('mission-split-layout');
  if (splitLayout) {
    splitLayout.style.gridTemplateColumns = pbcState.phase === 'combat' ? '2fr 1fr' : '1fr';
  }

  const progEl = document.getElementById('mission-progress');
  const aliveEnemies = (pbcState.enemies || []).filter(e => e.hp > 0);
  const mData = pbcState.missionData;

  const myVitBadge = player
    ? `<span style="background:#7f1d1d; border:1px solid #fca5a5; padding:2px 8px; border-radius:5px;">❤️ <strong>${player.hp}/${player.maxHp}</strong></span> <span style="background:#1e3a8a; border:1px solid #93c5fd; padding:2px 8px; border-radius:5px;">🌀 <strong>${player.chakra}/${player.maxChakra}</strong></span>`
    : '';

  if (progEl && mData) {
    const stars = '★'.repeat(mData.difficultyStars || 2) + '☆'.repeat(5 - (mData.difficultyStars || 2));
    if (pbcState.phase === 'stage') {
      const st = mData.stages[pbcState.stageIndex];
      const badge = st.type === 'dialogue' ? `💬 Dialogo con ${st.npcName}` : `🎲 Prova: ${st.statLabel} (Difficoltà ${st.dc})`;
      progEl.innerHTML = `<div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
        ${myVitBadge}
        <span>📜 <strong>${mData.title}</strong> [${stars}] &nbsp;|&nbsp; 📍 ${st.location} &nbsp;|&nbsp; <strong>${badge}</strong></span>
      </div>`;
    } else if (pbcState.phase === 'failed') {
      progEl.innerHTML = `${myVitBadge} &nbsp; 💀 <strong>MISSIONE FALLITA — Soccorso all'Ospedale del Villaggio</strong>`;
    } else if (aliveEnemies.length > 0) {
      const activePos = plannedMove || pbcState.playerPos || { x: 3, y: 4 };
      const dist0 = getGridDistanceMeters(activePos, aliveEnemies[0]);
      const losOk = hasClearLineOfSight(activePos, aliveEnemies[0]);
      const losTag = !losOk ? ` <span style="background:#92400e; padding:2px 6px; border-radius:4px;">🧱 VISUALE COPERTA</span>` : '';
      const enemyList = aliveEnemies.map(e => {
        const stIcons = (pbcState.effects || []).filter(ef => ef.target === 'enemy' && ef.statusId).map(ef => `${STATUS_CATALOG[ef.statusId]?.icon || ''}${ef.rounds}r`).join(' ');
        return `👹 <strong>${e.name}</strong>${stIcons ? ' [' + stIcons + ']' : ''}`;
      }).join(' &nbsp;|&nbsp; ');
      progEl.innerHTML = `<div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
        ${myVitBadge}
        <span>🎯 Distanza: <strong>${dist0}m</strong>${losTag} &nbsp;|&nbsp; ${enemyList}</span>
      </div>`;
    } else {
      progEl.innerHTML = `${myVitBadge} &nbsp; 🏆 <strong>MISSIONE COMPLETATA!</strong>`;
    }
  }

  const logBox = document.getElementById('pbc-log');
  logBox.innerHTML = pbcState.logs.map(line => `<div style="margin-bottom:8px;">${line}</div>`).join('');
  logBox.scrollTop = logBox.scrollHeight;
  renderTacticalGrid();
  refreshActionMenus();
}

async function startPbCMission(rankKey) {
  if (!isHost) return alert("Solo il Caposquadra (Host) può avviare la missione!");
  if (partyMembers.length === 0) initSoloParty();

  const isLesson = typeof ACADEMY_LESSONS !== 'undefined' && Boolean(ACADEMY_LESSONS[rankKey]);
  const rule = (!isLesson && typeof MISSION_RANK_RULES !== 'undefined') ? MISSION_RANK_RULES[rankKey] : null;
  const curRankVal = RANK_ORDER[player.rank || 'Genin'] || 1;
  const reqRankVal = RANK_ORDER[rule?.reqRank || 'Genin'] || 1;
  if (rule && (curRankVal < reqRankVal || player.level < rule.minLvl)) {
    return alert(`Requisiti non soddisfatti! Serve Grado ${rule.reqRank} e almeno Livello ${rule.minLvl}.`);
  }

  const partyMaxLvl = Math.max(...partyMembers.map(m => m.level || 1));
  myCooldowns = {};
  plannedMove = null;
  const mData = pickRandomMissionData(rankKey, partyMaxLvl);
  const stars = '★'.repeat(mData.difficultyStars || 2) + '☆'.repeat(5 - (mData.difficultyStars || 2));
  const firstStage = mData.stages[0];

  const introLogs = [
    `<div style="background:rgba(139,69,19,0.12); border-left:4px solid #8b261d; padding:8px 10px; border-radius:6px;">
      <strong>📜 ${mData.title}</strong> &nbsp;|&nbsp; Difficoltà: <strong>${stars}</strong><br>
      <strong>🏛️ Committente:</strong> ${mData.client}<br>
      <strong>📍 Luogo di Partenza:</strong> ${mData.startLocation}
    </div>`,
    `<strong>🗺️ Tappa 1 — ${firstStage.location}:</strong><br>${firstStage.desc}`
  ];

  if (firstStage.type === 'dialogue') {
    introLogs.push(`🗣️ <strong>${firstStage.npcName}:</strong> <em>${firstStage.npcOpening}</em>`);
  } else {
    introLogs.push(`🎲 <strong>Prova Richiesta (${firstStage.statLabel} — Difficoltà ${firstStage.dc}):</strong> Descrivi come affronti l'ostacolo e premi <strong>⚔️ Agisci</strong>!`);
  }

  pbcState = {
    active: true,
    phase: 'stage',
    stageIndex: 0,
    dialogueTurns: 0,
    rank: rankKey,
    nextRank: mData.nextRank || null,
    missionData: mData,
    playerPos: { x: 3, y: 4 },
    obstacles: KONOHA_ARENA_OBSTACLES.map(o => ({ x: o.x, y: o.y, icon: o.type === 'wall' ? '🧱' : '🌲' })),
    enemies: mData.enemies,
    effects: [],
    thrownKunai: [],
    logs: introLogs
  };
  broadcastState();
}

function getElementMultiplier(atkEl, defEl) {
  const a = (atkEl || '').split(' ')[0];
  const d = (defEl || '').split(' ')[0];
  const beats = { Fuoco: 'Vento', Vento: 'Fulmine', Fulmine: 'Terra', Terra: 'Acqua', Acqua: 'Fuoco' };
  if (beats[a] === d) return 1.3;
  if (beats[d] === a) return 0.8;
  return 1.0;
}

function parseMaxRange(rangeStr) {
  if (!rangeStr || rangeStr.includes('Personale')) return 99;
  const match = rangeStr.match(/(\d+)m/);
  return match ? parseInt(match[1], 10) : 2;
}

function getEffectBonus(statName) {
  return (pbcState.effects || []).filter(e => e.stat === statName).reduce((sum, e) => sum + e.val, 0);
}

function getStatusMalus(targetSide, type) {
  const active = (pbcState.effects || []).filter(e => e.target === targetSide && e.statusId);
  let val = 0;
  active.forEach(e => {
    if (type === 'hit' && ['paralyzed', 'blinded', 'trapped'].includes(e.statusId)) val += 3;
    if (type === 'defTai' && ['slowed', 'paralyzed'].includes(e.statusId)) val += 2;
    if (type === 'defTai' && ['exposed', 'trapped'].includes(e.statusId)) val += 3;
    if (type === 'defNin' && e.statusId === 'paralyzed') val += 2;
    if (type === 'defNin' && ['exposed', 'trapped'].includes(e.statusId)) val += 3;
    if (type === 'defGen' && ['paralyzed', 'trapped'].includes(e.statusId)) val += 3;
  });
  return val;
}

function sendPlayerAction() {
  if (!pbcState.active) return alert("Avvia prima una missione!");
  const input = document.getElementById('pbc-action-input');
  const text = input.value.trim();
  const isDash = Boolean(document.getElementById('dash-mode-check')?.checked);
  let supId = isDash ? 'none' : document.getElementById('use-support-select').value;
  let atkId = isDash ? 'none' : document.getElementById('use-attack-select').value;
  const iId = document.getElementById('use-item-select').value;

  if (pbcState.phase === 'combat' && !text && !plannedMove && !isDash && supId === 'none' && atkId === 'none' && iId === 'none') {
    return alert("Clicca una casella per muoverti, scrivi un'azione o seleziona un attacco!");
  }

  const allJutsus = getAvailableJutsusForPlayer(player);
  const supObj = (supId !== 'none' && supId !== 'flash_step') ? allJutsus.find(j => j.id === supId) : null;
  const atkJutsuObj = (atkId !== 'none' && atkId !== 'basic_atk') ? allJutsus.find(j => j.id === atkId) : null;

  if (supObj && atkJutsuObj) {
    return alert("Non puoi usare due Jutsu nello stesso turno! Abbina il Supporto con un Attacco con Arma.");
  }

  const der = getDerivedStats(player);
  let totalChakraCost = supId === 'flash_step' ? 15 : 0;
  if (supObj && pbcState.phase === 'combat') totalChakraCost += getJutsuStats(supObj, player).finalChakra;
  if (atkJutsuObj && pbcState.phase === 'combat') totalChakraCost += getJutsuStats(atkJutsuObj, player).finalChakra;

  const armorDiscount = (der.armorBase?.id === 'outfit_cloak') ? 3 : 0;
  if (totalChakraCost > 0) totalChakraCost = Math.max(5, totalChakraCost - armorDiscount);

  if (player.chakra < totalChakraCost) {
    return alert(`Chakra insufficiente! Servono ${totalChakraCost} Chakra.`);
  }

  player.chakra -= totalChakraCost;
  if (supObj && pbcState.phase === 'combat') {
    const cd = getJutsuStats(supObj, player).finalCd;
    if (cd > 0) myCooldowns[supObj.id] = cd + 1;
  }
  if (atkJutsuObj && pbcState.phase === 'combat') {
    const cd = getJutsuStats(atkJutsuObj, player).finalCd;
    if (cd > 0) myCooldowns[atkJutsuObj.id] = cd + 1;
  }

  if (iId !== 'none') {
    if (!player.backpack || !player.backpack[iId] || player.backpack[iId] <= 0) {
      return alert("Oggetto non presente nello Zaino!");
    }
    player.backpack[iId]--;
    if (player.backpack[iId] <= 0) delete player.backpack[iId];
    if (iId === 'soldier_pill') player.chakra = Math.min(player.maxChakra, player.chakra + 45);
    if (iId === 'med_salve') player.hp = Math.min(player.maxHp, player.hp + 45);
  }

  const moveTarget = plannedMove ? { ...plannedMove } : null;
  plannedMove = null;
  if (document.getElementById('dash-mode-check')) document.getElementById('dash-mode-check').checked = false;

  savePlayer();
  input.value = '';
  const myId = peer ? peer.id : 'local';
  const meInParty = partyMembers.find(m => m.id === myId);
  if (meInParty) { Object.assign(meInParty, buildMySummary()); meInParty.id = myId; }

  if (isHost) processComboTurnOnHost(myId, text, supId, atkId, iId, moveTarget, isDash);
  else if (hostConn && hostConn.open) hostConn.send({ type: 'ACTION', actorId: myId, actionText: text, supId, atkId, itemId: iId, moveTarget, isDash });
}

async function processComboTurnOnHost(actorId, actionText, supId, atkId, itemId, moveTarget, isDash) {
  const actor = partyMembers.find(m => m.id === actorId) || partyMembers[0];
  const der = actor.derived || { speed: 8, atkTai: 2, atkNin: 2, atkGen: 2, defTai: 10, defNin: 10, defGen: 10, weaponDmgBonus: 0, eqWeapons: [] };
  const enemies = pbcState.enemies || [];
  const allJutsus = getAvailableJutsusForPlayer(actor);
  const mData = pbcState.missionData;

  if (pbcState.phase === 'stage' && mData) {
    const st = mData.stages[pbcState.stageIndex];
    const lower = (actionText || '').toLowerCase();
    pbcState.logs.push(`<strong>🥷 ${actor.name}:</strong> «${actionText || 'Sì, è tutto chiaro!'}»`);

    if (st.type === 'dialogue') {
      const isAcademyLesson = Boolean(mData.lessonStep);
      const wantsAdvance = isAcademyLesson || /(sì|si|chiaro|capito|pronto|ok|certo|prosegu|avanti|vado|parto)/.test(lower);
      const isThreat = /(minacc|uccid|attacc|spad|kunai|forza|pagherai|guai)/.test(lower);
      const isPersuade = /(persuad|convinc|aiut|ryo|offr|per favore|pace|ragion|fid|promett|diplom)/.test(lower);

      let topicKey = 'ask';
      if (isThreat) topicKey = 'threaten';
      else if (isPersuade) topicKey = 'persuade';

      let npcReply = st.npcTopics[topicKey];
      const apiKey = localStorage.getItem('shinobi_gemini_key');
      if (apiKey && !isAcademyLesson) {
        const prompt = `Sei ${st.npcName} in un RPG di Naruto. Hai appena detto: "${st.npcOpening}". Il ninja ${actor.name} ti dice: "${actionText}". Rispondi in personaggio in 2 frasi coerenti con l'indizio (${st.npcTopics[topicKey]}). Rispondi SOLO in JSON: {"reply":"risposta"}`;
        try {
          const res = await callGeminiMaster(apiKey, prompt);
          npcReply = `«${res.reply}»`;
        } catch (e) {}
      }

      pbcState.dialogueTurns = (pbcState.dialogueTurns || 0) + 1;
      pbcState.logs.push(`🗣️ <strong>${st.npcName}:</strong> <em>${npcReply}</em>`);

      if (topicKey === 'persuade') {
        pbcState.effects.push({ target: 'enemy', statusId: 'exposed', rounds: 2 });
      }

      if (wantsAdvance || isThreat || pbcState.dialogueTurns >= 2) {
        advanceMissionStage(actor);
      } else {
        pbcState.logs.push(`<small>💬 Puoi fare un'altra domanda a <strong>${st.npcName}</strong> oppure scrivere <strong>"prosegui"</strong> per andare avanti!</small>`);
      }
      return broadcastState();
    }

    if (st.type === 'skill_check') {
      const effStats = der.effStats || actor.stats;
      const statVal = effStats[st.stat] || 5;
      const mod = Math.floor((statVal - 4) / 2);
      const d20 = Math.floor(Math.random() * 20) + 1;
      const total = d20 + mod;

      if (total >= st.dc) {
        pbcState.logs.push(`🎲 <strong>Prova ${st.statLabel} SUPERATA!</strong> (Tiro <strong>${total}</strong> [d20:${d20} ${mod >= 0 ? '+' + mod : mod}] vs Difficoltà ${st.dc})<br><span style="color:green;">✅ ${st.successText}</span>`);
        if (st.stealthDamage && enemies[0]) {
          enemies[0].hp = Math.max(15, enemies[0].hp - st.stealthDamage);
        }
      } else {
        pbcState.logs.push(`🎲 <strong>Prova ${st.statLabel} FALLITA!</strong> (Tiro <strong>${total}</strong> [d20:${d20} ${mod >= 0 ? '+' + mod : mod}] vs Difficoltà ${st.dc})<br><span style="color:#991b1b;">⚠️ ${st.failText}</span>`);
        if (st.stat === 'cos' || st.stat === 'agi') actor.hp = Math.max(10, actor.hp - 15);
        if (st.stat === 'mnd') actor.chakra = Math.max(10, actor.chakra - 15);
      }
      advanceMissionStage(actor);
      return broadcastState();
    }
  }

  const aliveBefore = enemies.filter(e => e.hp > 0);
  const supObj = (supId !== 'none' && supId !== 'flash_step') ? allJutsus.find(j => j.id === supId) : null;
  const atkJutsuObj = (atkId !== 'none' && atkId !== 'basic_atk') ? allJutsus.find(j => j.id === atkId) : null;
  const isBasicAtk = atkId === 'basic_atk';
  const iObj = itemId !== 'none' ? CONSUMABLE_CATALOG.find(i => i.id === itemId) : null;

  let lines = [];
  if (moveTarget) {
    const stepM = Math.max(Math.abs(moveTarget.x - pbcState.playerPos.x), Math.abs(moveTarget.y - pbcState.playerPos.y)) * CELL_METERS;
    pbcState.playerPos = { x: moveTarget.x, y: moveTarget.y };
    const dashTxt = isDash ? ' <strong>(🏃 SCATTO!)</strong>' : '';
    lines.push(`👣 Si sposta di <strong>${stepM}m</strong> sull'arena${dashTxt}`);
  } else if (isDash) {
    lines.push(`🏃 Esegue uno <strong>Scatto</strong> difensivo sul posto.`);
  }

  if (supId === 'flash_step') {
    lines.push(`⚡ Usa <strong>Dislocazione Istantanea (Shunshin)</strong> (+6m di scatto rapido)!`);
  }

  if (iObj?.id === 'smoke_bomb') {
    const stInfo = STATUS_CATALOG.blinded;
    pbcState.effects.push({ target: 'enemy', statusId: 'blinded', rounds: 2 });
    lines.push(`💣 Usa <strong>Bomba Fumogena</strong> → Infligge ${stInfo.icon} <strong>${stInfo.name} (2 round)</strong>: <em>${stInfo.desc}</em>`);
  } else if (iObj?.id === 'ninja_wire') {
    const stInfo = STATUS_CATALOG.trapped;
    pbcState.effects.push({ target: 'enemy', statusId: 'trapped', rounds: 2 });
    lines.push(`🕸️ Usa <strong>Filo Ninja</strong> → Infligge ${stInfo.icon} <strong>${stInfo.name} (2 round)</strong>: <em>${stInfo.desc}</em>`);
  }

  if (supObj && (aliveBefore.length > 0 || supObj.category === 'heal' || supObj.range?.includes('Personale'))) {
    const dist = aliveBefore.length > 0 ? getGridDistanceMeters(pbcState.playerPos, aliveBefore[0]) : 2;
    const supRange = parseMaxRange(supObj.range);
    if (supObj.category === 'heal') {
      const jStats = getJutsuStats(supObj, actor);
      const effStats = der.effStats || actor.stats;
      const healAmt = Math.round((supObj.baseHeal || 20) + (effStats.mnd || 5) * (supObj.healMult || 2.0) + (jStats.mastery - 1) * 8);
      actor.hp = Math.min(actor.maxHp, actor.hp + healAmt);
      let cleanseTxt = '';
      if (supObj.cleanse) {
        pbcState.effects = (pbcState.effects || []).filter(e => e.target !== 'player' || !e.statusId);
        cleanseTxt = ' e <strong>purifica tutti gli status negativi</strong>';
      }
      lines.push(`💚 <strong>${supObj.name}</strong> → Rigenera <strong>+${healAmt} HP</strong>${cleanseTxt}!`);
    } else if (supObj.category === 'debuff' && dist > supRange) {
      lines.push(`⚠️ <strong>${supObj.name} fuori portata!</strong> (Sei a ${dist}m, serve max ${supRange}m)`);
    } else if (supObj.category === 'debuff') {
      const stInfo = supObj.statusId ? STATUS_CATALOG[supObj.statusId] : null;
      pbcState.effects = pbcState.effects.filter(e => e.statusId !== supObj.statusId);
      pbcState.effects.push({ target: 'enemy', statusId: supObj.statusId || 'exposed', rounds: supObj.duration || 2 });
      const descTxt = stInfo ? `${stInfo.icon} <strong>${stInfo.name} (${supObj.duration || 2} round)</strong>: <em>${stInfo.desc}</em>` : supObj.formulaText;
      lines.push(`⛓️ <strong>${supObj.name}</strong> → Infligge ${descTxt}`);
    } else {
      const jStats = getJutsuStats(supObj, actor);
      const val = supObj.bonusVal + Math.floor((jStats.mastery - 1) / 2);
      pbcState.effects = pbcState.effects.filter(e => e.name !== supObj.name);
      pbcState.effects.push({ name: supObj.name, target: 'player', stat: supObj.bonusStat, val, rounds: supObj.duration });
      lines.push(`✨ <strong>${supObj.name}</strong> attivato! (${supObj.formulaText})`);
    }
  }

  if ((atkJutsuObj || isBasicAtk) && aliveBefore.length > 0) {
    const primaryTarget = aliveBefore[0];
    const dist = getGridDistanceMeters(pbcState.playerPos, primaryTarget);
    const eqWeps = der.eqWeapons || [];
    const wepMaxRange = eqWeps.length > 0 ? Math.max(...eqWeps.map(w => w.maxRange || 2)) : 2;
    const maxRange = atkJutsuObj ? parseMaxRange(atkJutsuObj.range) : wepMaxRange;
    const wepHasArea = isBasicAtk && eqWeps.some(w => w.id === 'wep_fan' && isProficientWithWeapon(actor, w));
    const isArea = (atkJutsuObj && (atkJutsuObj.targets || '').includes('Area')) || wepHasArea;
    const losClear = hasClearLineOfSight(pbcState.playerPos, primaryTarget);

    if (dist > maxRange) {
      lines.push(`⚠️ <strong>Attacco fuori portata!</strong> Sei a ${dist}m ma arriva massimo a ${maxRange}m.`);
    } else if (!isArea && dist > 2 && !losClear) {
      lines.push(`🚫 <strong>Visuale bloccata da un edificio o muro!</strong> Spostati lateralmente sull'arena per avere linea di tiro.`);
    } else {
      const atkType = atkJutsuObj ? atkJutsuObj.type : 'tai';
      const jStats = atkJutsuObj ? getJutsuStats(atkJutsuObj, actor) : null;
      const effStats = der.effStats || actor.stats;

      const hasTrapped = (pbcState.effects || []).some(e => e.target === 'enemy' && e.statusId === 'trapped');
      const genBonus = hasTrapped ? Math.round((effStats.gen || 5) * 1.4) : 0;
      const byakugoDmgBonus = atkType === 'tai' ? getEffectBonus('byakugo') * 2 : 0;
      const basicAvg = Math.round(5 + (effStats.tai || 5) * 1.0 + (der.weaponDmgBonus || 0) + genBonus + byakugoDmgBonus);

      const rawAvg = jStats ? (jStats.finalDmg + byakugoDmgBonus) : basicAvg;
      const minD = jStats ? (jStats.minDmg + byakugoDmgBonus) : Math.max(2, Math.round(rawAvg * 0.85));
      const maxD = jStats ? (jStats.maxDmg + byakugoDmgBonus) : Math.max(minD + 2, Math.round(rawAvg * 1.15));
      const baseDmg = Math.floor(Math.random() * (maxD - minD + 1)) + minD;

      const masteryHit = jStats ? Math.floor(jStats.mastery / 2) : 0;
      const wLabel = eqWeps.length > 0 ? eqWeps.map(w => w.name).join(' + ') : 'Attacco Mani Nude';
      const techName = atkJutsuObj ? `${atkJutsuObj.name} (Livello ${jStats.mastery})` : wLabel;
      const targets = isArea ? aliveBefore : [primaryTarget];

      const atkStatVal = atkType === 'nin' ? der.atkNin : (atkType === 'gen' ? der.atkGen : der.atkTai);
      const hitBuff = getEffectBonus('hit') + getEffectBonus('speedAndHit') + getEffectBonus('byakugo');
      const isRangedTech = atkJutsuObj && (atkType === 'nin' || atkType === 'gen') && maxRange > 4;
      const isPureThrownWep = isBasicAtk && eqWeps.length > 0 && eqWeps.every(w => w.useType === 'Lancio');
      const meleePenalty = (dist <= 2 && (isRangedTech || isPureThrownWep)) ? -3 : 0;

      const d20 = Math.floor(Math.random() * 20) + 1;
      const attackRoll = atkStatVal + masteryHit + d20 + hitBuff + meleePenalty + (iObj?.id === 'paper_bomb' ? 4 : 0);

      targets.forEach(target => {
        const rawDef = atkType === 'nin' ? target.defNin : (atkType === 'gen' ? target.defGen : target.defTai);
        const statusDefMalus = getStatusMalus('enemy', atkType === 'nin' ? 'defNin' : (atkType === 'gen' ? 'defGen' : 'defTai'));
        const targetDef = Math.max(6, rawDef - statusDefMalus);
        const atkEl = (isBasicAtk && eqWeps.some(w => w.id === 'wep_raijin')) ? 'Fulmine' : actor.element;
        const elMult = (atkType === 'nin' || eqWeps.some(w => w.id === 'wep_raijin')) ? getElementMultiplier(atkEl, target.element) : 1.0;

        let hitStatus = 'SCHIVATO / MANCATO';
        let finalDamage = 0;
        const isCrit = d20 === 20 || (d20 > 1 && attackRoll >= targetDef + 7);
        const armorPierce = (isBasicAtk && eqWeps.some(w => w.id === 'wep_kubikiribocho' && isProficientWithWeapon(actor, w))) ? 0.80 : 1.0;
        const effectiveDef = Math.round((isCrit ? targetDef * 0.70 : targetDef) * armorPierce);
        const mitigation = 18 / (18 + effectiveDef);

        if (isCrit) {
          hitStatus = d20 === 20 ? '🌟 20 NATURALE! CRITICO' : 'COLPO CRITICO';
          finalDamage = Math.max(3, Math.round(baseDmg * elMult * 1.3 * mitigation));
        } else if (d20 > 1 && attackRoll >= targetDef) {
          hitStatus = 'A SEGNO';
          finalDamage = Math.max(2, Math.round(baseDmg * elMult * mitigation));
        } else if (d20 > 1 && attackRoll === targetDef - 1) {
          hitStatus = 'COLPO DI STRISCIO';
          finalDamage = Math.max(1, Math.round(baseDmg * elMult * 0.5 * mitigation));
        }

        target.hp = Math.max(0, target.hp - finalDamage);
        let specialNote = '';
        if (finalDamage > 0 && isBasicAtk && eqWeps.some(w => w.id === 'wep_samehada' && isProficientWithWeapon(actor, w))) {
          actor.chakra = Math.min(actor.maxChakra, actor.chakra + 10);
          specialNote += ' 🦈 <em>(Samehada assorbe +10 Chakra!)</em>';
        }
        lines.push(`🎲 <strong>${techName}</strong> su <strong>${target.name}</strong>: Tiro <strong>${attackRoll}</strong> (d20:${d20}) vs Difesa <strong>${targetDef}</strong> → <strong>${hitStatus}</strong> (<strong>-${finalDamage} HP</strong>)${specialNote}`);
      });

      if (isBasicAtk && dist > 2) {
        const kIdx = (player.equipped?.weaponObjs || []).findIndex(w => w.catId === 'wep_kunai');
        if (kIdx !== -1) {
          const [thrownInst] = player.equipped.weaponObjs.splice(kIdx, 1);
          if (!pbcState.thrownKunai) pbcState.thrownKunai = [];
          pbcState.thrownKunai.push(thrownInst);
          const meP = partyMembers.find(m => m.id === actor.id);
          if (meP) meP.derived = getDerivedStats(player);
          lines.push(`🎯 <em>Hai lanciato il tuo Kunai sul bersaglio! Potrai recuperarlo a fine scontro.</em>`);
        }
      }
    }
  }

  const aliveAfter = enemies.filter(e => e.hp > 0);
  const isBurned = (pbcState.effects || []).some(e => e.target === 'enemy' && e.statusId === 'burned');
  if (isBurned && aliveAfter.length > 0) {
    aliveAfter.forEach(en => { en.hp = Math.max(0, en.hp - 8); });
    lines.push(`🔥 <strong>Status Ustionato:</strong> Le fiamme infliggono <strong>-8 HP</strong> fissi ai nemici!`);
  }

  const hasByakugo = (pbcState.effects || []).some(e => e.target === 'player' && e.stat === 'byakugo');
  if (hasByakugo && actor.hp > 0) {
    actor.hp = Math.min(actor.maxHp, actor.hp + 25);
    lines.push(`💠 <strong>Sigillo Byakugō:</strong> Rigeneri automaticamente <strong>+25 HP</strong>!`);
  }

  const stillAlive = enemies.filter(e => e.hp > 0);
  stillAlive.forEach(en => {
    const eD20 = Math.floor(Math.random() * 20) + 1;
    const hitMalus = getStatusMalus('enemy', 'hit');
    const defAllBuff = getEffectBonus('defAll') + getEffectBonus('byakugo');
    const coverBonus = hasAdjacentCover(pbcState.playerPos) ? 2 : 0;
    const curDist = getGridDistanceMeters(pbcState.playerPos, en);
    const eSteps = Math.max(2, Math.floor((en.speed || (6 + (en.agi || 5))) / CELL_METERS));

    const usableJutsus = (en.jutsus || []).filter(j => (en.chakra || 0) >= (j.chakra || 15));
    const chosenJutsu = (usableJutsus.length > 0 && Math.random() < 0.72)
      ? usableJutsus[Math.floor(Math.random() * usableJutsus.length)]
      : null;

    let chosenType = chosenJutsu ? chosenJutsu.type : 'tai';
    let eDesc = '';
    let playerDefUsed = der.defTai;
    const eqInfo = en.weapon ? ` con <em>${en.weapon.name}</em>` : '';

    if (chosenJutsu) {
      en.chakra = Math.max(0, (en.chakra || 0) - (chosenJutsu.chakra || 15));
      const jRange = parseMaxRange(chosenJutsu.range);
      if (curDist > jRange && jRange < 99) {
        const dx = Math.sign(pbcState.playerPos.x - en.gx);
        const dy = Math.sign(pbcState.playerPos.y - en.gy);
        for (let s = 0; s < eSteps; s++) {
          if (getGridDistanceMeters(pbcState.playerPos, en) <= jRange) break;
          const nx = en.gx + dx, ny = en.gy + dy;
          const blocked = (pbcState.obstacles || []).some(o => o.x === nx && o.y === ny) || (nx === pbcState.playerPos.x && ny === pbcState.playerPos.y);
          if (!blocked && nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) { en.gx = nx; en.gy = ny; }
        }
      }
      eDesc = `Usa <strong>${chosenJutsu.name}</strong> (${en.element})`;
      playerDefUsed = (chosenType === 'nin' ? der.defNin + coverBonus : (chosenType === 'gen' ? der.defGen : der.defTai + coverBonus)) + defAllBuff;

      if (chosenJutsu.category === 'shield' || chosenJutsu.category === 'buff') {
        eDesc += ` → Si potenzia!`;
        lines.push(`👹 <strong>${en.name}:</strong> ${eDesc}`);
        return;
      }
    } else {
      const wepRange = en.weapon ? (en.weapon.maxRange || 2) : 2;
      if (curDist > wepRange) {
        const dx = Math.sign(pbcState.playerPos.x - en.gx);
        const dy = Math.sign(pbcState.playerPos.y - en.gy);
        for (let s = 0; s < eSteps; s++) {
          if (getGridDistanceMeters(pbcState.playerPos, en) <= wepRange) break;
          const nx = en.gx + dx, ny = en.gy + dy;
          const blocked = (pbcState.obstacles || []).some(o => o.x === nx && o.y === ny) || (nx === pbcState.playerPos.x && ny === pbcState.playerPos.y);
          if (!blocked && nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) { en.gx = nx; en.gy = ny; }
        }
      }
      const newDist = getGridDistanceMeters(pbcState.playerPos, en);
      eDesc = newDist <= 2 ? `Avanza a ${newDist}m e colpisce in mischia${eqInfo}` : `Attacca da ${newDist}m${eqInfo}`;
      playerDefUsed = der.defTai + defAllBuff + getEffectBonus('defTai') + (newDist > 2 ? coverBonus : 0);
    }

    const rawEnemyStat = chosenType === 'tai' ? (en.tai || 6) : (chosenType === 'nin' ? (en.nin || 6) : (en.gen || 6));
    const enemyRoll = Math.floor(((rawEnemyStat || 6) - 4) / 2) + Math.floor((en.agi || 5) / 4) + eD20 - hitMalus;

    if (eD20 === 20 || (eD20 > 1 && enemyRoll >= playerDefUsed)) {
      if (chosenJutsu && chosenJutsu.category === 'debuff' && chosenJutsu.statusId) {
        const stInfo = STATUS_CATALOG[chosenJutsu.statusId];
        pbcState.effects.push({ target: 'player', statusId: chosenJutsu.statusId, rounds: chosenJutsu.duration || 2 });
        eDesc += ` → Infligge ${stInfo ? `${stInfo.icon} <strong>${stInfo.name} (${chosenJutsu.duration || 2} round)</strong>: <em>${stInfo.desc}</em>` : 'un malus'}!`;
      } else {
        const raw = chosenJutsu ? Math.round(en.atk * 1.3) : Math.round(en.atk * 1.05);
        const pMitigation = 18 / (18 + playerDefUsed);
        const dmg = Math.max(4, Math.round(raw * (eD20 === 20 ? 1.3 : 1.0) * pMitigation));
        actor.hp = Math.max(0, actor.hp - dmg);
        eDesc += ` → <strong>COLPITO! (-${dmg} HP)</strong>`;
      }
    } else {
      eDesc += ` → <strong>SCHIVATO / BLOCCATO! (0 HP)</strong>`;
    }
    lines.push(`👹 <strong>${en.name}:</strong> ${eDesc} <em>(Tiro ${enemyRoll} vs Difesa ${playerDefUsed})</em>`);
  });

  pbcState.effects = (pbcState.effects || []).map(e => ({ ...e, rounds: e.rounds - 1 })).filter(e => e.rounds > 0);
  const box = `<div style="background:rgba(0,0,0,0.06); padding:6px 10px; border-radius:6px; font-size:0.85rem; margin-top:4px;">${lines.join('<br>')}</div>`;
  pbcState.logs.push(`<strong>🥷 ${actor.name}:</strong> ${actionText || 'Agisce'}${box}`);
  checkMissionEnd(actor);
  broadcastState(true);
}

function advanceMissionStage(actor) {
  const mData = pbcState.missionData;
  pbcState.stageIndex++;
  pbcState.dialogueTurns = 0;

  if (pbcState.stageIndex < mData.stages.length) {
    const nextSt = mData.stages[pbcState.stageIndex];
    pbcState.logs.push(`<strong>🗺️ Tappa ${pbcState.stageIndex + 1} — ${nextSt.location}:</strong><br>${nextSt.desc}`);
    if (nextSt.type === 'dialogue') {
      pbcState.logs.push(`🗣️ <strong>${nextSt.npcName}:</strong> <em>${nextSt.npcOpening}</em>`);
    } else {
      pbcState.logs.push(`🎲 <strong>Prova Richiesta (${nextSt.statLabel} — Difficoltà ${nextSt.dc}):</strong> Descrivi cosa fai e premi <strong>⚔️ Agisci</strong>!`);
    }
  } else {
    pbcState.phase = 'combat';
    const enemyNames = (pbcState.enemies || []).map(e => {
      const gearInfo = [e.armor?.name, e.weapon?.name].filter(Boolean).join(', ');
      return `<strong>${e.name}</strong> [${e.role}${gearInfo ? ' • ' + gearInfo : ''}]`;
    }).join(' e ');
    pbcState.logs.push(`<strong>⚔️ SCONTRO FINALE — ${mData.combatLocation}:</strong><br>Appaiono ${enemyNames}! Clicca una casella verde sull'arena per muoverti e scegli il tuo attacco!`);
  }
}

function recoverThrownKunai() {
  if (!pbcState.thrownKunai || pbcState.thrownKunai.length === 0) return '';
  const count = pbcState.thrownKunai.length;
  pbcState.thrownKunai.forEach(kInst => {
    const usedH = (player.equipped.weaponObjs || []).reduce((s, w) => s + (getCatalogBase(w.catId)?.hands || 1), 0);
    if (usedH < 2) player.equipped.weaponObjs.push(kInst);
    else player.gearBag.push(kInst);
  });
  pbcState.thrownKunai = [];
  return `<br>🗡️ <strong>Recupero Armi:</strong> Hai raccolto ${count} Kunai lanciato/i dal terreno!`;
}

function checkMissionEnd(actor) {
  const currentHp = actor ? actor.hp : player.hp;

  if (currentHp <= 0) {
    pbcState.active = false;
    pbcState.phase = 'failed';
    const kunaiMsg = recoverThrownKunai();
    const medicalFee = Math.floor((player.ryo || 0) * 0.15);
    player.ryo = Math.max(0, (player.ryo || 0) - medicalFee);
    player.hp = Math.min(player.maxHp, 15);
    player.chakra = Math.min(player.maxChakra, 15);
    if (actor) {
      actor.hp = player.hp;
      actor.chakra = player.chakra;
    }
    savePlayer();
    pbcState.logs.push(`<div style="background:rgba(220,38,38,0.15); border-left:4px solid #dc2626; padding:8px 10px; border-radius:6px; color:#991b1b;">
      <strong>💀 MISSIONE FALLITA! I tuoi Punti Vita sono scesi a 0.</strong><br>
      🏥 Una squadra medica d'emergenza ti ha tratto in salvo all'Ospedale del Villaggio (HP e Chakra ripristinati a 15 • Spese mediche: -${medicalFee} Ryo).${kunaiMsg}<br>
      Clicca su <strong>🏛️ Torna al Villaggio</strong> in alto per rientrare!
    </div>`);
    return;
  }

  const alive = (pbcState.enemies || []).filter(e => e.hp > 0);
  if (alive.length === 0) {
    pbcState.active = false;
    const mData = pbcState.missionData || {};
    const ryoWon = mData.rewardRyo || 95;
    const expWon = mData.rewardExp || 65;
    const kunaiMsg = recoverThrownKunai();

    player.ryo += ryoWon;
    if (pbcState.nextRank) {
      player.rank = pbcState.nextRank;
      player.freePoints = (player.freePoints || 0) + 1;
    }

    let academyMsg = '';
    if (mData.lessonStep) {
      player.academyProgress = Math.max(player.academyProgress || 0, mData.lessonStep);
      (mData.freeJutsus || []).forEach(jId => {
        if (!player.jutsus.includes(jId)) player.jutsus.push(jId);
        if (!player.jutsuLevels) player.jutsuLevels = {};
        player.jutsuLevels[jId] = 1;
      });
      if (mData.freeComp && !(player.competences || []).includes(mData.freeComp)) {
        player.competences.push(mData.freeComp);
      }
      if (mData.bonusStatPoint) {
        player.freePoints = (player.freePoints || 0) + mData.bonusStatPoint;
      }
      academyMsg = `<br>🎓 <strong style="color:#15803d;">LEZIONE ACCADEMIA SUPERATA! Hai appreso gratuitamente le nuove tecniche!</strong>`;
    }

    let dropMsg = '';
    const stars = mData.difficultyStars || 2;
    const dropChance = (!mData.lessonStep) ? (stars >= 5 ? 0.65 : (stars >= 4 ? 0.45 : (stars >= 3 ? 0.28 : 0.14))) : 0;
    if (Math.random() < dropChance && typeof rollDropStatBonuses === 'function') {
      const isLeg = stars >= 5 && Math.random() < 0.40;
      const tier = isLeg ? 'Leggendaria' : 'Rara';
      const pool = [...ARMOR_CATALOG.filter(a => a.cost > 0), ...WEAPON_CATALOG];
      const picked = pool[Math.floor(Math.random() * pool.length)];
      const bonuses = rollDropStatBonuses(tier);
      const inst = makeGearInstance(picked.id, bonuses);
      player.gearStorage.push(inst);
      dropMsg = `<br>🎁 <strong style="color:#b45309;">BOTTINO SPECIALE DROPPATO: ${picked.name} [${tier}: ${formatStatBonuses(bonuses)}]</strong> (inviato al Deposito del Villaggio)!`;
    }

    const leveledUp = (typeof gainExp === 'function') ? gainExp(expWon) : false;
    savePlayer();

    const promoMsg = pbcState.nextRank ? `<br>🎖️ <strong>PROMOZIONE UFFICIALE! Ora sei ${player.rank} (+1 Punto Caratteristica)!</strong>` : '';
    const lvlMsg = leveledUp ? `<br>🎉 <strong>LEVEL UP! Sei salito al Livello ${player.level}/20 (+4 Punti Caratteristica)!</strong>` : '';
    pbcState.logs.push(`<strong style="color:green;">🏆 OBBIETTIVO RAGGIUNTO! +${ryoWon} Ryo e +${expWon} EXP!${academyMsg}${promoMsg}${lvlMsg}${kunaiMsg}${dropMsg}<br>Clicca su 🏛️ Torna al Villaggio in alto per rientrare!</strong>`);
  }
}

async function callGeminiMaster(apiKey, prompt) {
  const endpoint = "https://googleapis.com" + apiKey;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });
  const data = await res.json();
  const raw = data.candidates[0].content.parts[0].text.replace(/```json|```/g, '').trim();
  return JSON.parse(raw);
}

setTimeout(() => { if (player) initSoloParty(); }, 300);
