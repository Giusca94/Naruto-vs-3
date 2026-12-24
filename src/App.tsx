/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Info, RotateCcw, Settings, ShieldAlert } from 'lucide-react';
import { AcademyView } from './components/AcademyView';
import { ArmoryView } from './components/ArmoryView';
import { CharacterCreator } from './components/CharacterCreator';
import { FoodShopView } from './components/FoodShopView';
import { InventoryView } from './components/InventoryView';
import { MissionHub } from './components/MissionHub';
import { PlayerSidebar } from './components/PlayerSidebar';
import { RyoIcon } from './components/RyoIcon';
import { SettingsView } from './components/SettingsView';
import { TrainingView } from './components/TrainingView';
import { VillageMap } from './components/VillageMap';
import {
  applyGainExp,
  createInitialCombatState,
  endPlayerTurn,
  executePlayerBonus,
  executePlayerDash,
  executePlayerItem,
  executePlayerMain,
  executePlayerMove,
  resolvePlayerReaction,
  resolveStageStep,
  startMission,
} from './game/combatEngine';
import type { TurnResolutionResult } from './game/combatEngine';
import { ARMOR_CATALOG, COMPETENCE_CATALOG, CONSUMABLE_CATALOG, WEAPON_CATALOG, makeGearInstance } from './game/items';
import { getAvailableJutsusForPlayer, getJutsuStatReq } from './game/jutsus';
import {
  MAX_STAT_CAP,
  STAT_LABELS,
  appendElementToString,
  canUnlockGear,
  computeCurrentWeight,
  computeMaxChakra,
  computeMaxHp,
  getAvailableElementUnlocks,
  getEffectiveStats,
  getMaxCarryWeight,
  getPlayerElementsList,
  getStatUpgradeCost,
  normalizePlayer,
} from './game/rules';
import { playSfx } from './game/sfx';
import type {
  CombatState,
  CombatVfx,
  ElementName,
  FloatingText,
  FoodItemDef,
  GridPos,
  PlaybackEvent,
  Player,
  PurchaseHistoryEntry,
  SpritePose,
  StatKey,
  VillageTab,
} from './game/types';

const SAVE_KEY = 'shinobi_save';
const UNDO_KEY = 'shinobi_undo_log';
const MAX_UNDO_HISTORY = 10;

interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'ok' | 'error';
}

function loadSavedPlayer(): Player | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Player>;
    if (!parsed || !parsed.name) return null;
    return normalizePlayer(parsed);
  } catch {
    return null;
  }
}

function loadPurchaseHistory(): PurchaseHistoryEntry[] {
  try {
    const raw = localStorage.getItem(UNDO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PurchaseHistoryEntry[]).slice(0, MAX_UNDO_HISTORY) : [];
  } catch {
    return [];
  }
}

function withRecalculatedPools(p: Player): Player {
  const eff = getEffectiveStats(p);
  const maxHp = computeMaxHp(eff.cos, p.level);
  const maxChakra = computeMaxChakra(eff.nin, eff.gen, p.level);
  return {
    ...p,
    maxHp,
    maxChakra,
    hp: Math.min(Math.max(0, p.hp), maxHp),
    chakra: Math.min(Math.max(0, p.chakra), maxChakra),
  };
}

function pickLivingTarget(combat: CombatState, currentTargetId: string | null): string | null {
  if (currentTargetId && combat.enemies.some((e) => e.id === currentTargetId && e.hp > 0)) {
    return currentTargetId;
  }
  const firstAlive = combat.enemies.find((e) => e.hp > 0);
  return firstAlive ? firstAlive.id : null;
}

function isoFacing(from: GridPos, to: GridPos, fallback: 'left' | 'right'): 'left' | 'right' {
  const dx = (to.x - to.y) - (from.x - from.y);
  if (dx > 0) return 'right';
  if (dx < 0) return 'left';
  return fallback;
}

function buildEnemyPosMap(combat: CombatState): Record<string, GridPos> {
  const map: Record<string, GridPos> = {};
  combat.enemies.forEach((e) => {
    map[e.id] = { x: e.gx, y: e.gy };
  });
  return map;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export default function App() {
  const [player, setPlayer] = useState<Player | null>(() => loadSavedPlayer());
  const [activeTab, setActiveTab] = useState<VillageTab>('map');
  const [combat, setCombat] = useState<CombatState>(() => createInitialCombatState());
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [previewActionId, setPreviewActionId] = useState<string | null>(null);
  const [tacticalMode, setTacticalMode] = useState<boolean>(true);
  const [popups, setPopups] = useState<FloatingText[]>([]);
  const [activeVfx, setActiveVfx] = useState<CombatVfx[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [pendingLevelUpRedirect, setPendingLevelUpRedirect] = useState<boolean>(false);
  const [purchaseHistory, setPurchaseHistory] = useState<PurchaseHistoryEntry[]>(() => loadPurchaseHistory());

  // Live animated sprite states (Dofus-style step-by-step walk + attack/cast/hurt poses)
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [activeTurnId, setActiveTurnId] = useState<string>('player');
  const [playerRenderPos, setPlayerRenderPos] = useState<GridPos>({ x: 3, y: 6 });
  const [playerPose, setPlayerPose] = useState<SpritePose>('idle');
  const [playerFacing, setPlayerFacing] = useState<'left' | 'right'>('right');
  const [enemyRenderPos, setEnemyRenderPos] = useState<Record<string, GridPos>>({});
  const [enemyPoses, setEnemyPoses] = useState<Record<string, SpritePose>>({});
  const [enemyFacings, setEnemyFacings] = useState<Record<string, 'left' | 'right'>>({});

  const toastTimerRef = useRef<number | null>(null);
  const popupTimerRef = useRef<number | null>(null);
  const vfxTimerRef = useRef<number | null>(null);
  const playTokenRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      playTokenRef.current += 1;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
      if (vfxTimerRef.current) window.clearTimeout(vfxTimerRef.current);
    };
  }, []);

  const notify = (message: string, tone: 'info' | 'ok' | 'error' = 'info') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  };

  const showPopups = (items: FloatingText[], duration = 1050) => {
    if (items.length === 0) return;
    if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
    setPopups(items);
    popupTimerRef.current = window.setTimeout(() => {
      setPopups([]);
    }, duration);
  };

  const showVfx = (items: CombatVfx[], duration = 560) => {
    if (items.length === 0) return;
    if (vfxTimerRef.current) window.clearTimeout(vfxTimerRef.current);
    setActiveVfx(items);
    vfxTimerRef.current = window.setTimeout(() => {
      setActiveVfx([]);
    }, duration);
  };

  const syncSpritesToState = (c: CombatState) => {
    setPlayerRenderPos({ ...c.playerPos });
    setEnemyRenderPos(buildEnemyPosMap(c));
    setPlayerPose('idle');
    setEnemyPoses({});
    const facings: Record<string, 'left' | 'right'> = {};
    c.enemies.forEach((e) => {
      facings[e.id] = isoFacing({ x: e.gx, y: e.gy }, c.playerPos, 'left');
    });
    setEnemyFacings(facings);
  };

  const savePlayer = (nextRaw: Player) => {
    const next = withRecalculatedPools(nextRaw);
    setPlayer(next);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      notify('Impossibile salvare nello spazio locale del browser.', 'error');
    }
    return next;
  };

  const persistHistory = (next: PurchaseHistoryEntry[]) => {
    const trimmed = next.slice(0, MAX_UNDO_HISTORY);
    setPurchaseHistory(trimmed);
    try {
      localStorage.setItem(UNDO_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
  };

  const pushPurchase = (entry: Omit<PurchaseHistoryEntry, 'id'>) => {
    const full: PurchaseHistoryEntry = {
      ...entry,
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    persistHistory([full, ...purchaseHistory]);
  };

  /** Step-by-step animated playback for player & enemy movement, attacks, casts, and hurt flashes. */
  const playActionResult = async (res: TurnResolutionResult, options?: { staggerEnemies?: boolean }) => {
    const token = ++playTokenRef.current;
    const isStale = () => playTokenRef.current !== token;

    if (res.error) {
      notify(res.error, 'error');
      return;
    }

    const events: PlaybackEvent[] = res.events || [];
    setIsAnimating(true);

    const getVfxTiming = (vfxList: CombatVfx[] | undefined): { duration: number; impactDelay: number } => {
      if (!vfxList || vfxList.length === 0) return { duration: 650, impactDelay: 0 };
      if (vfxList.some((v) => v.phase === 'end')) return { duration: 840, impactDelay: 0 };
      if (vfxList.some((v) => v.kind === 'ice_mirrors')) return { duration: 1920, impactDelay: 820 };
      if (vfxList.some((v) => v.kind === 'rasenshuriken')) return { duration: 2000, impactDelay: 880 };
      if (vfxList.some((v) => v.kind === 'fire_dragon')) return { duration: 1860, impactDelay: 880 };
      if (vfxList.some((v) => v.kind === 'water_dragon')) return { duration: 1860, impactDelay: 880 };
      if (vfxList.some((v) => v.kind === 'earth_pillars')) return { duration: 1420, impactDelay: 820 };
      if (vfxList.some((v) => v.kind === 'fire_annihilation')) return { duration: 1800, impactDelay: 720 };
      if (vfxList.some((v) => v.kind === 'lava_torrent')) return { duration: 1900, impactDelay: 860 };
      if (vfxList.some((v) => v.kind === 'earth_golem')) return { duration: 1860, impactDelay: 860 };
      if (vfxList.some((v) => v.kind === 'ice_needles')) return { duration: 1820, impactDelay: 820 };
      if (vfxList.some((v) => v.kind === 'water_wave')) return { duration: 1780, impactDelay: 720 };
      if (vfxList.some((v) => v.kind === 'wind_vortex')) return { duration: 1780, impactDelay: 760 };
      if (vfxList.some((v) => v.kind === 'water_bullet')) return { duration: 1800, impactDelay: 800 };
      if (vfxList.some((v) => v.kind === 'fire_phoenix')) return { duration: 1780, impactDelay: 840 };
      if (vfxList.some((v) => v.kind === 'wind_blade')) return { duration: 1780, impactDelay: 840 };
      if (vfxList.some((v) => v.kind === 'earth_headhunter')) return { duration: 1760, impactDelay: 360 };
      if (vfxList.some((v) => v.kind === 'fire_ball')) return { duration: 1760, impactDelay: 820 };
      if (vfxList.some((v) => v.kind === 'wind_gust')) return { duration: 1740, impactDelay: 820 };
      if (vfxList.some((v) => v.kind === 'wind_veil')) return { duration: 1340, impactDelay: 0 };
      if (vfxList.some((v) => v.kind === 'gen_darkness')) return { duration: 1480, impactDelay: 860 };
      if (vfxList.some((v) => v.kind === 'gen_nirvana')) return { duration: 1460, impactDelay: 860 };
      if (vfxList.some((v) => v.kind === 'gen_kokohi')) return { duration: 1360, impactDelay: 780 };
      if (vfxList.some((v) => v.kind === 'gen_jubaku')) return { duration: 1480, impactDelay: 860 };
      if (vfxList.some((v) => v.kind === 'gen_kai')) return { duration: 1720, impactDelay: 0 };
      if (vfxList.some((v) => v.kind === 'water_prison')) return { duration: 1400, impactDelay: 800 };
      if (vfxList.some((v) => v.kind === 'fire_ash')) return { duration: 1400, impactDelay: 820 };
      if (vfxList.some((v) => v.kind === 'earth_swamp')) return { duration: 1400, impactDelay: 820 };
      if (vfxList.some((v) => v.kind === 'water_mist')) return { duration: 1400, impactDelay: 800 };
      if (vfxList.some((v) => v.kind === 'water_wall' || v.kind === 'earth_wall')) return { duration: 1340, impactDelay: 760 };
      return { duration: 650, impactDelay: 0 };
    };

    try {
      if (options?.staggerEnemies && events.length > 0) {
        const enemyPosTracker: Record<string, GridPos> = { ...enemyRenderPos };
        let prevActorId = '';
        // Enemy phase: play each enemy's walk and attack/cast clearly one after another with calm pacing
        for (const ev of events) {
          if (isStale()) return;

          if (ev.side === 'enemy' && ev.id && ev.id !== prevActorId) {
            prevActorId = ev.id;
            setActiveTurnId(ev.id);
            await sleep(480);
            if (isStale()) return;
          }

          if (ev.kind === 'move' && ev.path && ev.path.length > 1) {
            if (ev.side === 'player') {
              setPlayerPose('walk');
              for (let i = 1; i < ev.path.length; i++) {
                if (isStale()) return;
                setPlayerFacing((prev) => isoFacing(ev.path![i - 1], ev.path![i], prev));
                setPlayerRenderPos(ev.path[i]);
                await sleep(260);
              }
              setPlayerPose('idle');
            } else {
              setEnemyPoses((p) => ({ ...p, [ev.id]: 'walk' }));
              for (let i = 1; i < ev.path.length; i++) {
                if (isStale()) return;
                enemyPosTracker[ev.id] = ev.path[i];
                setEnemyFacings((f) => ({
                  ...f,
                  [ev.id]: isoFacing(ev.path![i - 1], ev.path![i], f[ev.id] || 'left'),
                }));
                setEnemyRenderPos((pos) => ({ ...pos, [ev.id]: ev.path![i] }));
                await sleep(260);
              }
              setEnemyPoses((p) => ({ ...p, [ev.id]: 'idle' }));
            }
          } else if (ev.kind === 'attack' || ev.kind === 'cast' || ev.kind === 'heal') {
            if (ev.side === 'enemy') {
              if (ev.facingTarget) {
                const cur = enemyPosTracker[ev.id] || ev.facingTarget;
                setEnemyFacings((f) => ({
                  ...f,
                  [ev.id]: isoFacing(cur, ev.facingTarget!, f[ev.id] || 'left'),
                }));
              }
              const timing = getVfxTiming(ev.vfx);
              setEnemyPoses((p) => ({ ...p, [ev.id]: ev.kind === 'attack' ? 'attack' : 'cast' }));
              if (ev.vfx && ev.vfx.length > 0) showVfx(ev.vfx, timing.duration);
              if (timing.impactDelay > 0) {
                await sleep(timing.impactDelay);
                if (isStale()) return;
                if (ev.popups && ev.popups.length > 0) showPopups(ev.popups, 1320);
                await sleep(Math.max(300, timing.duration - timing.impactDelay));
              } else {
                if (ev.popups && ev.popups.length > 0) showPopups(ev.popups, 1320);
                await sleep(680);
              }
              setEnemyPoses((p) => ({ ...p, [ev.id]: 'idle' }));
            } else {
              const timing = getVfxTiming(ev.vfx);
              setPlayerPose(ev.kind === 'attack' ? 'attack' : 'cast');
              if (ev.vfx && ev.vfx.length > 0) showVfx(ev.vfx, timing.duration);
              if (timing.impactDelay > 0) {
                await sleep(timing.impactDelay);
                if (isStale()) return;
                if (ev.popups && ev.popups.length > 0) showPopups(ev.popups, 1320);
                await sleep(Math.max(300, timing.duration - timing.impactDelay));
              } else {
                if (ev.popups && ev.popups.length > 0) showPopups(ev.popups, 1320);
                await sleep(620);
              }
              setPlayerPose('idle');
            }
          } else if (ev.kind === 'hurt') {
            if (ev.side === 'player') {
              setPlayerPose('hurt');
              await sleep(420);
              setPlayerPose('idle');
            } else {
              setEnemyPoses((p) => ({ ...p, [ev.id]: 'hurt' }));
              await sleep(420);
              setEnemyPoses((p) => ({ ...p, [ev.id]: 'idle' }));
            }
          }
        }
        await sleep(250);
        if (isStale()) return;
      } else {
        // Immediate player action: smooth walk OR attack/cast + VFX + hurt recoil
        const moveEv = events.find((e) => e.side === 'player' && e.kind === 'move' && e.path && e.path.length > 1);
        if (moveEv && moveEv.path) {
          if (res.popups.length > 0) showPopups(res.popups, 1200);
          setPlayerPose('walk');
          for (let i = 1; i < moveEv.path.length; i++) {
            if (isStale()) return;
            setPlayerFacing((prev) => isoFacing(moveEv.path![i - 1], moveEv.path![i], prev));
            setPlayerRenderPos(moveEv.path[i]);
            await sleep(260);
          }
          setPlayerPose('idle');
        } else {
          const actEv = events.find((e) => e.side === 'player' && (e.kind === 'attack' || e.kind === 'cast' || e.kind === 'heal'));
          if (actEv) {
            if (actEv.facingTarget) {
              setPlayerFacing((prev) => isoFacing(combat.playerPos, actEv.facingTarget!, prev));
            }
            setPlayerPose(actEv.kind === 'attack' ? 'attack' : 'cast');
          }
          const timing = getVfxTiming(res.vfx);
          if (res.vfx.length > 0) showVfx(res.vfx, timing.duration);
          const hurtIds = events.filter((e) => e.side === 'enemy' && e.kind === 'hurt').map((e) => e.id);
          if (timing.impactDelay > 0) {
            await sleep(timing.impactDelay);
            if (isStale()) return;
            if (res.popups.length > 0) showPopups(res.popups, 1320);
            if (hurtIds.length > 0) {
              setEnemyPoses((prev) => {
                const next = { ...prev };
                hurtIds.forEach((id) => {
                  next[id] = 'hurt';
                });
                return next;
              });
            }
            await sleep(Math.max(300, timing.duration - timing.impactDelay));
            if (hurtIds.length > 0) setEnemyPoses({});
          } else {
            if (res.popups.length > 0) showPopups(res.popups, 1320);
            if (hurtIds.length > 0) {
              await sleep(180);
              setEnemyPoses((prev) => {
                const next = { ...prev };
                hurtIds.forEach((id) => {
                  next[id] = 'hurt';
                });
                return next;
              });
              await sleep(420);
              setEnemyPoses({});
            } else if (actEv || res.vfx.length > 0) {
              await sleep(480);
            }
          }
          setPlayerPose('idle');
        }
      }

      if (isStale()) return;

      savePlayer(res.player);
      setCombat(res.state);
      syncSpritesToState(res.state);
      setActiveTurnId('player');
      setSelectedTargetId(pickLivingTarget(res.state, selectedTargetId));
      setPreviewActionId(null);

      if (res.leveledUp) {
        setPendingLevelUpRedirect(true);
        notify(`Sei salito al Livello ${res.player.level}! +4 punti caratteristica.`, 'ok');
      } else if (res.state.phase === 'victory') {
        notify('Vittoria! Torna al villaggio per riposare.', 'ok');
      } else if (res.state.phase === 'failed') {
        notify('Sei stato sconfitto e soccorso all’ospedale del villaggio.', 'error');
      }
    } finally {
      if (!isStale()) {
        setActiveTurnId('player');
        setIsAnimating(false);
      }
    }
  };

  // --- Character Creation & Settings ---
  const handleCreateComplete = (created: Player) => {
    savePlayer(normalizePlayer(created));
    const initC = createInitialCombatState();
    setCombat(initC);
    syncSpritesToState(initC);
    setActiveTab('map');
    playSfx('victory');
    notify(`Benvenuto nel villaggio, ${created.name}!`, 'ok');
  };

  const handleResetCharacter = () => {
    playTokenRef.current += 1;
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(UNDO_KEY);
    } catch {
      // Ignore storage errors
    }
    setPurchaseHistory([]);
    setPlayer(null);
    const initC = createInitialCombatState();
    setCombat(initC);
    syncSpritesToState(initC);
    setSelectedTargetId(null);
    setPreviewActionId(null);
    setActiveTurnId('player');
    setIsAnimating(false);
    setActiveTab('map');
    setPendingLevelUpRedirect(false);
    playSfx('click');
    notify('Salvataggio azzerato. Puoi creare un nuovo shinobi.', 'info');
  };

  // --- Village Actions (Food Shop & Rest) ---
  const handleBuyFood = (food: FoodItemDef) => {
    if (!player) return;
    const isFull = player.hp >= player.maxHp && player.chakra >= player.maxChakra;
    if (isFull) {
      notify('Hai già Vita e Chakra al massimo.', 'info');
      return;
    }
    if (player.ryo < food.cost) {
      notify(`Ryo insufficienti per ${food.name} (${food.cost} Ryo).`, 'error');
      return;
    }
    const nextHp = food.fullRestore ? player.maxHp : Math.min(player.maxHp, player.hp + food.hpRestore);
    const nextChakra = food.fullRestore ? player.maxChakra : Math.min(player.maxChakra, player.chakra + food.chakraRestore);
    const gainedHp = nextHp - player.hp;
    const gainedCh = nextChakra - player.chakra;
    savePlayer({ ...player, ryo: player.ryo - food.cost, hp: nextHp, chakra: nextChakra });
    playSfx('heal');
    const parts: string[] = [];
    if (gainedHp > 0) parts.push(`+${gainedHp} Vita`);
    if (gainedCh > 0) parts.push(`+${gainedCh} Chakra`);
    notify(`${food.name} consumato! ${parts.length > 0 ? parts.join(' · ') : 'Forze recuperate.'}`, 'ok');
  };

  const handleFreeRest = () => {
    if (!player) return;
    const targetHp = Math.ceil(player.maxHp * 0.5);
    const targetCh = Math.ceil(player.maxChakra * 0.5);
    if (player.hp >= targetHp && player.chakra >= targetCh) {
      notify('Hai già almeno il 50% di Vita e Chakra. Ordina un piatto per recuperare di più.', 'info');
      return;
    }
    savePlayer({
      ...player,
      hp: Math.max(player.hp, targetHp),
      chakra: Math.max(player.chakra, targetCh),
    });
    playSfx('heal');
    notify('Riposo all’Infermeria completato: Vita e Chakra riportati almeno al 50%.', 'ok');
  };

  // --- Undo Last Purchase ---
  const handleUndoLastPurchase = (shop: 'academy' | 'armory') => {
    if (!player) return;
    const idx = purchaseHistory.findIndex((entry) => entry.shop === shop);
    if (idx === -1) {
      notify('Nessun acquisto recente da annullare in questo edificio.', 'info');
      return;
    }
    const entry = purchaseHistory[idx];
    const nextHistory = purchaseHistory.filter((_, i) => i !== idx);

    if (entry.kind === 'jutsu') {
      if (!player.jutsus.includes(entry.itemId)) {
        persistHistory(nextHistory);
        notify('Questa tecnica non risulta più tra quelle apprese.', 'info');
        return;
      }
      const allJ = getAvailableJutsusForPlayer(player);
      const dependent = allJ.find(
        (j) => j.reqJutsu === entry.itemId && player.jutsus.includes(j.id)
      );
      if (dependent) {
        notify(`Annulla prima "${dependent.name}" (dipende da questa tecnica).`, 'error');
        return;
      }
      const nextLevels = { ...player.jutsuLevels };
      delete nextLevels[entry.itemId];
      savePlayer({
        ...player,
        ryo: player.ryo + entry.costRyo,
        jutsus: player.jutsus.filter((id) => id !== entry.itemId),
        jutsuLevels: nextLevels,
      });
      persistHistory(nextHistory);
      playSfx('click');
      notify(`Acquisto annullato: ${entry.label} (+${entry.costRyo} Ryo rimborsati).`, 'ok');
      return;
    }

    if (entry.kind === 'jutsu_upgrade') {
      const cur = player.jutsuLevels[entry.itemId] || 1;
      const targetLvl = entry.prevMastery ?? Math.max(1, cur - 1);
      savePlayer({
        ...player,
        ryo: player.ryo + entry.costRyo,
        jutsuLevels: { ...player.jutsuLevels, [entry.itemId]: targetLvl },
      });
      persistHistory(nextHistory);
      playSfx('click');
      notify(`Potenziamento annullato: ${entry.label} (+${entry.costRyo} Ryo rimborsati).`, 'ok');
      return;
    }

    if (entry.kind === 'competence') {
      if (!player.competences.includes(entry.itemId)) {
        persistHistory(nextHistory);
        notify('Questa competenza non risulta più attiva.', 'info');
        return;
      }
      savePlayer({
        ...player,
        ryo: player.ryo + entry.costRyo,
        competences: player.competences.filter((id) => id !== entry.itemId),
      });
      persistHistory(nextHistory);
      playSfx('click');
      notify(`Acquisto annullato: ${entry.label} (+${entry.costRyo} Ryo rimborsati).`, 'ok');
      return;
    }

    if (entry.kind === 'gear') {
      const uid = entry.gearUid;
      let found = false;
      let nextBag = player.gearBag;
      let nextStorage = player.gearStorage;
      let nextArmor = player.equipped.armorObj;
      let nextWeapons = player.equipped.weaponObjs;

      if (uid && player.gearBag.some((g) => g.uid === uid)) {
        nextBag = player.gearBag.filter((g) => g.uid !== uid);
        found = true;
      } else if (uid && player.gearStorage.some((g) => g.uid === uid)) {
        nextStorage = player.gearStorage.filter((g) => g.uid !== uid);
        found = true;
      } else if (uid && player.equipped.weaponObjs.some((w) => w.uid === uid)) {
        nextWeapons = player.equipped.weaponObjs.filter((w) => w.uid !== uid);
        found = true;
      } else if (uid && player.equipped.armorObj?.uid === uid) {
        nextArmor = makeGearInstance('outfit_base');
        found = true;
      }

      if (!found) {
        persistHistory(nextHistory);
        notify('Oggetto non più presente nell’inventario.', 'info');
        return;
      }

      savePlayer({
        ...player,
        ryo: player.ryo + entry.costRyo,
        gearBag: nextBag,
        gearStorage: nextStorage,
        equipped: { armorObj: nextArmor, weaponObjs: nextWeapons },
      });
      persistHistory(nextHistory);
      playSfx('click');
      notify(`Acquisto annullato: ${entry.label} (+${entry.costRyo} Ryo rimborsati).`, 'ok');
      return;
    }

    if (entry.kind === 'consumable') {
      const fromStorage = entry.storedIn === 'storage';
      if (fromStorage && (player.storage[entry.itemId] || 0) > 0) {
        savePlayer({
          ...player,
          ryo: player.ryo + entry.costRyo,
          storage: { ...player.storage, [entry.itemId]: Math.max(0, (player.storage[entry.itemId] || 0) - 1) },
        });
      } else if ((player.backpack[entry.itemId] || 0) > 0) {
        savePlayer({
          ...player,
          ryo: player.ryo + entry.costRyo,
          backpack: { ...player.backpack, [entry.itemId]: Math.max(0, (player.backpack[entry.itemId] || 0) - 1) },
        });
      } else if ((player.storage[entry.itemId] || 0) > 0) {
        savePlayer({
          ...player,
          ryo: player.ryo + entry.costRyo,
          storage: { ...player.storage, [entry.itemId]: Math.max(0, (player.storage[entry.itemId] || 0) - 1) },
        });
      } else {
        persistHistory(nextHistory);
        notify('Consumabile già utilizzato: impossibile rimborsare.', 'error');
        return;
      }
      persistHistory(nextHistory);
      playSfx('click');
      notify(`Acquisto annullato: ${entry.label} (+${entry.costRyo} Ryo rimborsati).`, 'ok');
    }
  };

  // --- Academy ---
  const handleBuyJutsu = (id: string) => {
    if (!player) return;
    const allJ = getAvailableJutsusForPlayer(player);
    const j = allJ.find((item) => item.id === id);
    if (!j) return;
    if (player.jutsus.includes(id)) {
      notify('Hai già appreso questa tecnica.', 'info');
      return;
    }
    if (player.level < (j.minLvl || 1)) {
      notify(`Richiede il Livello ${j.minLvl}.`, 'error');
      return;
    }
    if (j.reqJutsu && !player.jutsus.includes(j.reqJutsu)) {
      notify('Apprendi prima la tecnica precedente del ramo.', 'error');
      return;
    }
    const req = getJutsuStatReq(j);
    if (req) {
      const eff = getEffectiveStats(player);
      if ((eff[req.stat] || 5) < req.val) {
        notify(`Richiede ${STAT_LABELS[req.stat]} ${req.val} (attuale ${eff[req.stat] || 5}).`, 'error');
        return;
      }
    }
    if (player.ryo < j.costRyo) {
      notify(`Ryo insufficienti (servono ${j.costRyo} Ryo).`, 'error');
      return;
    }
    savePlayer({
      ...player,
      ryo: player.ryo - j.costRyo,
      jutsus: [...player.jutsus, id],
      jutsuLevels: { ...player.jutsuLevels, [id]: 1 },
    });
    if (j.costRyo > 0) {
      pushPurchase({
        shop: 'academy',
        kind: 'jutsu',
        itemId: id,
        label: j.name,
        costRyo: j.costRyo,
      });
    }
    playSfx('jutsu');
    notify(`Tecnica appresa: ${j.name}.`, 'ok');
  };

  const handleUpgradeJutsu = (id: string, cost: number) => {
    if (!player) return;
    if (!player.jutsus.includes(id)) return;
    const cur = player.jutsuLevels[id] || 1;
    if (cur >= 5) {
      notify('Maestria già al livello massimo (5/5).', 'info');
      return;
    }
    if (player.ryo < cost) {
      notify(`Ryo insufficienti per il potenziamento (${cost} Ryo).`, 'error');
      return;
    }
    const jDef = getAvailableJutsusForPlayer(player).find((x) => x.id === id);
    savePlayer({
      ...player,
      ryo: player.ryo - cost,
      jutsuLevels: { ...player.jutsuLevels, [id]: cur + 1 },
    });
    pushPurchase({
      shop: 'academy',
      kind: 'jutsu_upgrade',
      itemId: id,
      label: `${jDef?.name || 'Tecnica'} (Liv. ${cur + 1})`,
      costRyo: cost,
      prevMastery: cur,
    });
    playSfx('levelUp');
    notify(`Maestria portata al Livello ${cur + 1}/5.`, 'ok');
  };

  const handleBuyCompetence = (id: string) => {
    if (!player) return;
    const comp = COMPETENCE_CATALOG.find((c) => c.id === id);
    if (!comp) return;
    if (player.competences.includes(id)) {
      notify('Competenza già appresa.', 'info');
      return;
    }
    if (player.level < comp.minLvl) {
      notify(`Richiede il Livello ${comp.minLvl}.`, 'error');
      return;
    }
    if (player.ryo < comp.costRyo) {
      notify(`Ryo insufficienti (${comp.costRyo} Ryo).`, 'error');
      return;
    }
    savePlayer({ ...player, ryo: player.ryo - comp.costRyo, competences: [...player.competences, id] });
    pushPurchase({
      shop: 'academy',
      kind: 'competence',
      itemId: id,
      label: comp.name,
      costRyo: comp.costRyo,
    });
    playSfx('jutsu');
    notify(`Competenza sbloccata: ${comp.name}.`, 'ok');
  };

  // --- Armory ---
  const handleBuyGear = (id: string) => {
    if (!player) return;
    const armor = ARMOR_CATALOG.find((a) => a.id === id);
    const weapon = WEAPON_CATALOG.find((w) => w.id === id);
    const cons = CONSUMABLE_CATALOG.find((c) => c.id === id);

    if (armor || weapon) {
      const item = (armor || weapon)!;
      if (!canUnlockGear(player, item)) {
        notify(`Richiede Liv. ${item.minLvl} e rango ${item.reqRank}.`, 'error');
        return;
      }
      if (player.ryo < item.cost) {
        notify(`Ryo insufficienti (${item.cost} Ryo).`, 'error');
        return;
      }
      const inst = makeGearInstance(item.id);
      savePlayer({ ...player, ryo: player.ryo - item.cost, gearBag: [...player.gearBag, inst] });
      pushPurchase({
        shop: 'armory',
        kind: 'gear',
        itemId: item.id,
        label: item.name,
        costRyo: item.cost,
        gearUid: inst.uid,
        storedIn: 'bag',
      });
      playSfx('click');
      notify(`Acquistato ${item.name} (spostato nello zaino).`, 'ok');
      return;
    }

    if (cons) {
      if (player.ryo < cons.cost) {
        notify(`Ryo insufficienti (${cons.cost} Ryo).`, 'error');
        return;
      }
      const nextWeight = computeCurrentWeight(player) + cons.weight;
      if (nextWeight > getMaxCarryWeight(player)) {
        savePlayer({
          ...player,
          ryo: player.ryo - cons.cost,
          storage: { ...player.storage, [cons.id]: (player.storage[cons.id] || 0) + 1 },
        });
        pushPurchase({
          shop: 'armory',
          kind: 'consumable',
          itemId: cons.id,
          label: cons.name,
          costRyo: cons.cost,
          storedIn: 'storage',
        });
        playSfx('click');
        notify(`Zaino pieno: ${cons.name} inviato al Deposito di casa.`, 'info');
        return;
      }
      savePlayer({
        ...player,
        ryo: player.ryo - cons.cost,
        backpack: { ...player.backpack, [cons.id]: (player.backpack[cons.id] || 0) + 1 },
      });
      pushPurchase({
        shop: 'armory',
        kind: 'consumable',
        itemId: cons.id,
        label: cons.name,
        costRyo: cons.cost,
        storedIn: 'bag',
      });
      playSfx('click');
      notify(`Acquistato 1× ${cons.name}.`, 'ok');
    }
  };

  // --- Inventory ---
  const handleEquipGear = (uid: string) => {
    if (!player) return;
    const item = player.gearBag.find((g) => g.uid === uid);
    if (!item) return;

    const armor = ARMOR_CATALOG.find((a) => a.id === item.catId);
    if (armor) {
      if (!canUnlockGear(player, armor)) {
        notify(`Richiede Liv. ${armor.minLvl} e rango ${armor.reqRank}.`, 'error');
        return;
      }
      const prevArmor = player.equipped.armorObj;
      const newBag = player.gearBag.filter((g) => g.uid !== uid);
      if (prevArmor) newBag.push(prevArmor);
      savePlayer({ ...player, equipped: { ...player.equipped, armorObj: item }, gearBag: newBag });
      playSfx('click');
      notify(`Indossata ${armor.name}.`, 'ok');
      return;
    }

    const weapon = WEAPON_CATALOG.find((w) => w.id === item.catId);
    if (weapon) {
      if (!canUnlockGear(player, weapon)) {
        notify(`Richiede Liv. ${weapon.minLvl} e rango ${weapon.reqRank}.`, 'error');
        return;
      }
      let newEquipped = [...player.equipped.weaponObjs];
      const newBag = player.gearBag.filter((g) => g.uid !== uid);
      const usedHands = () =>
        newEquipped.reduce((sum, wObj) => {
          const def = WEAPON_CATALOG.find((w) => w.id === wObj.catId);
          return sum + (def?.hands || 1);
        }, 0);
      while (usedHands() + weapon.hands > 2 && newEquipped.length > 0) {
        const removed = newEquipped.shift();
        if (removed) newBag.push(removed);
      }
      newEquipped = [...newEquipped, item];
      savePlayer({ ...player, equipped: { ...player.equipped, weaponObjs: newEquipped }, gearBag: newBag });
      playSfx('click');
      notify(`Equipaggiata ${weapon.name}.`, 'ok');
    }
  };

  const handleUnequipWeapon = (idx: number) => {
    if (!player) return;
    const target = player.equipped.weaponObjs[idx];
    if (!target) return;
    savePlayer({
      ...player,
      equipped: { ...player.equipped, weaponObjs: player.equipped.weaponObjs.filter((_, i) => i !== idx) },
      gearBag: [...player.gearBag, target],
    });
    playSfx('click');
    notify('Arma riposta nello zaino.', 'info');
  };

  const handleMoveGearToStorage = (uid: string) => {
    if (!player) return;
    const target = player.gearBag.find((g) => g.uid === uid);
    if (!target) return;
    savePlayer({
      ...player,
      gearBag: player.gearBag.filter((g) => g.uid !== uid),
      gearStorage: [...player.gearStorage, target],
    });
    playSfx('click');
    notify('Equipaggiamento depositato a casa.', 'info');
  };

  const handleMoveGearToBag = (uid: string) => {
    if (!player) return;
    const target = player.gearStorage.find((g) => g.uid === uid);
    if (!target) return;
    savePlayer({
      ...player,
      gearStorage: player.gearStorage.filter((g) => g.uid !== uid),
      gearBag: [...player.gearBag, target],
    });
    playSfx('click');
    notify('Equipaggiamento spostato nello zaino.', 'info');
  };

  const handleMoveConsToStorage = (id: string) => {
    if (!player) return;
    const qty = player.backpack[id] || 0;
    if (qty <= 0) return;
    savePlayer({
      ...player,
      backpack: { ...player.backpack, [id]: Math.max(0, qty - 1) },
      storage: { ...player.storage, [id]: (player.storage[id] || 0) + 1 },
    });
    playSfx('click');
  };

  const handleMoveConsToBag = (id: string) => {
    if (!player) return;
    const qty = player.storage[id] || 0;
    if (qty <= 0) return;
    const def = CONSUMABLE_CATALOG.find((c) => c.id === id);
    if (def && computeCurrentWeight(player) + def.weight > getMaxCarryWeight(player)) {
      notify('Carico massimo superato: libera spazio nello zaino.', 'error');
      return;
    }
    savePlayer({
      ...player,
      storage: { ...player.storage, [id]: Math.max(0, qty - 1) },
      backpack: { ...player.backpack, [id]: (player.backpack[id] || 0) + 1 },
    });
    playSfx('click');
  };

  // --- Training ---
  const handleUpgradeStat = (stat: StatKey) => {
    if (!player) return;
    const curVal = player.stats[stat];
    if (curVal >= MAX_STAT_CAP) {
      notify(`${STAT_LABELS[stat]} ha raggiunto il massimo naturale (${MAX_STAT_CAP}).`, 'info');
      return;
    }
    const cost = getStatUpgradeCost(curVal);
    if (player.freePoints < cost) {
      notify(`Servono ${cost} punti caratteristica.`, 'error');
      return;
    }
    const nextStats = { ...player.stats, [stat]: curVal + 1 };
    const nextPlayer = savePlayer({
      ...player,
      stats: nextStats,
      freePoints: player.freePoints - cost,
      hp: stat === 'cos' ? player.hp + 2 : player.hp,
      chakra: stat === 'nin' || stat === 'gen' ? player.chakra + 2 : player.chakra,
    });
    playSfx('levelUp');
    notify(`${STAT_LABELS[stat]} aumentata a ${nextPlayer.stats[stat]}.`, 'ok');
  };

  const handleUnlockElement = (el: ElementName) => {
    if (!player) return;
    if (getAvailableElementUnlocks(player) <= 0) {
      notify('Nessuno slot elemento Chakra disponibile: sali di grado per sbloccarne altri.', 'error');
      return;
    }
    const owned = getPlayerElementsList(player.element);
    if (owned.includes(el)) {
      notify(`Possiedi già la natura Chakra ${el}.`, 'info');
      return;
    }
    const nextUnlocked = [...(player.unlockedElements || []), el];
    savePlayer({
      ...player,
      unlockedElements: nextUnlocked,
      element: appendElementToString(player.element, el),
    });
    playSfx('levelUp');
    notify(`Nuova natura Chakra sbloccata: ${el}! Ora puoi apprendere le sue tecniche in Accademia.`, 'ok');
  };

  const handleTestLevelUp = () => {
    if (!player) return;
    const needed = Math.max(1, player.nextExp - player.exp);
    const res = applyGainExp(player, needed);
    if (!res.leveledUp) {
      notify('Hai già raggiunto il livello massimo.', 'info');
      return;
    }
    savePlayer(res.player);
    playSfx('levelUp');
    notify(`Sei salito al Livello ${res.player.level}! (+4 punti caratteristica, Vita e Chakra ripristinati).`, 'ok');
  };

  const handleTestAddRyo = () => {
    if (!player) return;
    const nextPlayer = savePlayer({ ...player, ryo: player.ryo + 500 });
    playSfx('click');
    notify(`+500 Ryo aggiunti (totale: ${nextPlayer.ryo} Ryo).`, 'ok');
  };

  // --- Missions & Free-Order Dofus Tactical Combat ---
  const handleStartMission = (rankKey: string) => {
    if (!player) return;
    playTokenRef.current += 1;
    const nextCombat = startMission(player, rankKey);
    setCombat(nextCombat);
    syncSpritesToState(nextCombat);
    setSelectedTargetId(pickLivingTarget(nextCombat, null));
    setPreviewActionId(null);
    setActiveTurnId('player');
    setIsAnimating(false);
    setPendingLevelUpRedirect(false);
    setActiveTab('missions');
    playSfx('click');
    notify(`Missione avviata: ${nextCombat.missionData?.title || rankKey}.`, 'info');
  };

  const handleStageStep = (opts: { topic?: 'ask' | 'persuade' | 'threaten'; actionText?: string; utilityJutsuId?: string }) => {
    if (!player) return;
    const res = resolveStageStep(player, combat, opts);
    if (res.error) {
      notify(res.error, 'error');
      return;
    }
    savePlayer(res.player);
    setCombat(res.state);
    syncSpritesToState(res.state);
    setSelectedTargetId(pickLivingTarget(res.state, selectedTargetId));
  };

  const handleMoveCell = (x: number, y: number) => {
    if (!player || isAnimating) return;
    const res = executePlayerMove(player, combat, { x, y });
    void playActionResult(res);
  };

  const handleDash = () => {
    if (!player || isAnimating) return;
    const res = executePlayerDash(player, combat);
    void playActionResult(res);
  };

  const handleUseBonus = (id: string) => {
    if (!player || isAnimating) return;
    const res = executePlayerBonus(player, combat, id);
    void playActionResult(res);
  };

  const handleCastAtCell = (x: number, y: number) => {
    if (!player || isAnimating || !previewActionId) return;
    const res = executePlayerMain(player, combat, previewActionId, selectedTargetId, { x, y });
    void playActionResult(res);
  };

  const handleUseItem = (id: string) => {
    if (!player || isAnimating) return;
    const res = executePlayerItem(player, combat, id, selectedTargetId);
    void playActionResult(res);
  };

  const handleEndTurn = () => {
    if (!player || isAnimating) return;
    const res = endPlayerTurn(player, combat);
    void playActionResult(res, { staggerEnemies: true });
  };

  const handleChooseReaction = (reactId: string) => {
    if (!player || isAnimating) return;
    const res = resolvePlayerReaction(player, combat, reactId);
    void playActionResult(res, { staggerEnemies: true });
  };

  const handleReturnToVillage = () => {
    playTokenRef.current += 1;
    const initC = createInitialCombatState();
    setCombat(initC);
    syncSpritesToState(initC);
    setSelectedTargetId(null);
    setPreviewActionId(null);
    setActiveTurnId('player');
    setIsAnimating(false);
    if (pendingLevelUpRedirect && player && player.freePoints > 0) {
      setPendingLevelUpRedirect(false);
      setActiveTab('training');
      notify('Usa i nuovi punti caratteristica al Campo di Allenamento.', 'info');
    } else {
      setActiveTab('map');
    }
    playSfx('click');
  };

  if (!player) {
    return (
      <div className="min-h-screen flex flex-col">
        {toast && (
          <div className="fixed top-4 right-4 z-50 max-w-sm">
            <div
              className={`rounded-lg px-4 py-2.5 shadow-xl border text-xs font-semibold flex items-center gap-2 ${
                toast.tone === 'error'
                  ? 'bg-[#5f1d14] text-[#fce7df] border-[#a94232]'
                  : toast.tone === 'ok'
                  ? 'bg-[#1f422b] text-[#e5f8ea] border-[#4f9a66]'
                  : 'bg-[#2b1c12] text-[#f5ecd9] border-[#7a5a3a]'
              }`}
            >
              {toast.tone === 'error' ? <ShieldAlert className="w-4 h-4 shrink-0" /> : toast.tone === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Info className="w-4 h-4 shrink-0" />}
              <span>{toast.message}</span>
            </div>
          </div>
        )}
        <main className="flex-1 w-full">
          <CharacterCreator onComplete={handleCreateComplete} onNotify={notify} />
        </main>
      </div>
    );
  }

  const inActiveMission = activeTab === 'missions' && (combat.active || combat.logs.length > 0);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="wood-panel border-b-2 border-[#6e4c2e] sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 h-12 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (!inActiveMission) setActiveTab('map');
            }}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
            disabled={inActiveMission}
          >
            <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#f6ead0]">
              Shinobi Chronicles
            </span>
            <span className="hidden sm:inline text-[11px] font-medium text-[#cbb08b]">
              RPG Tattico Isometrico
            </span>
          </button>

          <div className="flex items-center gap-2">
            {inActiveMission ? (
              <button
                type="button"
                onClick={handleReturnToVillage}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#8e6742] bg-[#3f2818] px-3 py-1 text-xs font-semibold text-[#f5e7cb] hover:bg-[#523520] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Esci al Villaggio
              </button>
            ) : (
              <>
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#f0dab6] tabular-nums whitespace-nowrap shrink-0">
                  <span>{player.name} · Liv. {player.level} ·</span>
                  <RyoIcon size={14} />
                  <strong className="text-[#ffd88a]">{player.ryo}</strong>
                  <span>Ryo</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'settings'
                      ? 'border-[#d4a359] bg-[#694425] text-[#fff6e3]'
                      : 'border-[#6e4c2e] bg-[#3a2517] text-[#e7d4b3] hover:bg-[#4c3220]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  Impostazioni
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed top-14 right-4 z-50 max-w-sm pointer-events-none">
          <div
            className={`rounded-lg px-4 py-2.5 shadow-xl border text-xs font-semibold flex items-center gap-2 ${
              toast.tone === 'error'
                ? 'bg-[#5f1d14] text-[#fce7df] border-[#a94232]'
                : toast.tone === 'ok'
                ? 'bg-[#1f422b] text-[#e5f8ea] border-[#4f9a66]'
                : 'bg-[#2b1c12] text-[#f5ecd9] border-[#7a5a3a]'
            }`}
          >
            {toast.tone === 'error' ? <ShieldAlert className="w-4 h-4 shrink-0" /> : toast.tone === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Info className="w-4 h-4 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <main
        className={`flex-1 w-full mx-auto px-3 sm:px-4 py-4 ${
          inActiveMission ? 'max-w-[1440px]' : 'max-w-[1360px]'
        }`}
      >
        <div
          className={`grid gap-4 items-start ${
            inActiveMission ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)]'
          }`}
        >
          {!inActiveMission && (
            <PlayerSidebar
              player={player}
              activeTab={activeTab}
              onNavigate={setActiveTab}
              onTestLevelUp={handleTestLevelUp}
              onTestAddRyo={handleTestAddRyo}
            />
          )}

          <div className="min-w-0">
            {activeTab === 'map' && (
              <VillageMap
                player={player}
                onSelectBuilding={setActiveTab}
              />
            )}

            {activeTab === 'academy' && (
              <AcademyView
                player={player}
                lastUndo={purchaseHistory.find((e) => e.shop === 'academy') || null}
                onBack={() => setActiveTab('map')}
                onStartLesson={handleStartMission}
                onBuyJutsu={handleBuyJutsu}
                onUpgradeJutsu={handleUpgradeJutsu}
                onBuyCompetence={handleBuyCompetence}
                onUndoLastPurchase={() => handleUndoLastPurchase('academy')}
              />
            )}

            {activeTab === 'armory' && (
              <ArmoryView
                player={player}
                lastUndo={purchaseHistory.find((e) => e.shop === 'armory') || null}
                onBack={() => setActiveTab('map')}
                onBuyGear={handleBuyGear}
                onUndoLastPurchase={() => handleUndoLastPurchase('armory')}
              />
            )}

            {activeTab === 'food' && (
              <FoodShopView
                player={player}
                onBack={() => setActiveTab('map')}
                onBuyFood={handleBuyFood}
                onFreeRest={handleFreeRest}
              />
            )}

            {activeTab === 'inventory' && (
              <InventoryView
                player={player}
                onBack={() => setActiveTab('map')}
                onEquipGear={handleEquipGear}
                onUnequipWeapon={handleUnequipWeapon}
                onMoveGearToStorage={handleMoveGearToStorage}
                onMoveGearToBag={handleMoveGearToBag}
                onMoveConsToStorage={handleMoveConsToStorage}
                onMoveConsToBag={handleMoveConsToBag}
              />
            )}

            {activeTab === 'training' && (
              <TrainingView
                player={player}
                onBack={() => setActiveTab('map')}
                onUpgradeStat={handleUpgradeStat}
                onUnlockElement={handleUnlockElement}
              />
            )}

            {activeTab === 'missions' && (
              <MissionHub
                player={player}
                combat={combat}
                activeTurnId={activeTurnId}
                selectedTargetId={selectedTargetId}
                selectedActionId={previewActionId}
                tacticalMode={tacticalMode}
                isAnimating={isAnimating}
                playerRenderPos={playerRenderPos}
                playerPose={playerPose}
                playerFacing={playerFacing}
                enemyRenderPos={enemyRenderPos}
                enemyPoses={enemyPoses}
                enemyFacings={enemyFacings}
                activeVfx={activeVfx}
                popups={popups}
                onBack={() => setActiveTab('map')}
                onStartMission={handleStartMission}
                onReturnToVillage={handleReturnToVillage}
                onToggleTacticalMode={() => setTacticalMode((v) => !v)}
                onSelectAction={setPreviewActionId}
                onMoveCell={handleMoveCell}
                onCastAtCell={handleCastAtCell}
                onCancelTargeting={() => setPreviewActionId(null)}
                onDash={handleDash}
                onSelectEnemy={setSelectedTargetId}
                onUseBonus={handleUseBonus}
                onUseItem={handleUseItem}
                onEndTurn={handleEndTurn}
                onChooseReaction={handleChooseReaction}
                onStageStep={handleStageStep}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                onBack={() => setActiveTab('map')}
                onResetCharacter={handleResetCharacter}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
