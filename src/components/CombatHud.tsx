import { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Crosshair,
  Droplets,
  Footprints,
  Heart,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Star,
  Wind,
} from 'lucide-react';
import { getPlayerRemainingMoveCells } from '../game/combatEngine';
import { CONSUMABLE_CATALOG } from '../game/items';
import {
  getAvailableJutsusForPlayer,
  getJutsuStats,
} from '../game/jutsus';
import {
  BASE_PA,
  CELL_METERS,
  computeFinalDamage,
  getDerivedStats,
  getEffectiveStats,
  getGridDistanceCells,
  getLiveCombatStats,
} from '../game/rules';
import type { CombatState, JutsuDef, Player } from '../game/types';
import { ActiveStatusBar } from './ActiveStatusBar';
import { AreaPatternSvg } from './AreaPatternSvg';
import { IconBadge } from './IconBadge';
import { EnemyPortraitIcon, PlayerPortraitIcon } from './IsoSprite';
import { JutsuAnimPreview } from './JutsuAnimPreview';
import { JutsuDetailCard } from './JutsuDetailCard';
import { TokenInspectCard } from './TokenInspectCard';

interface CombatHudProps {
  player: Player;
  combat: CombatState;
  activeTurnId: string;
  selectedTargetId: string | null;
  selectedActionId: string | null;
  isAnimating: boolean;
  onSelectAction: (actionId: string | null) => void;
  onSelectEnemy: (id: string) => void;
  onUseBonus: (id: string) => void;
  onUseItem: (id: string) => void;
  onDash: () => void;
  onEndTurn: () => void;
  onChooseReaction: (reactId: string) => void;
  onStageStep: (opts: { topic?: 'ask' | 'persuade' | 'threaten'; actionText?: string; utilityJutsuId?: string }) => void;
}

interface SimpleTooltipData {
  title: string;
  subtitle: string;
  rangeLabel?: string;
  showSingleSvg?: boolean;
  details: string[];
  accent: 'red' | 'amber' | 'emerald' | 'sky';
}

export function CombatHud({
  player,
  combat,
  activeTurnId,
  selectedTargetId,
  selectedActionId,
  isAnimating,
  onSelectAction,
  onSelectEnemy,
  onUseBonus,
  onUseItem,
  onDash,
  onEndTurn,
  onChooseReaction,
  onStageStep,
}: CombatHudProps) {
  const [hoveredJutsu, setHoveredJutsu] = useState<JutsuDef | null>(null);
  const [hoveredPortrait, setHoveredPortrait] = useState<{ side: 'player' | 'enemy'; id: string } | null>(null);
  const [simpleTooltip, setSimpleTooltip] = useState<SimpleTooltipData | null>(null);
  const [customText, setCustomText] = useState('');
  const [selectedUtility, setSelectedUtility] = useState('none');

  const allJ = useMemo(() => getAvailableJutsusForPlayer(player), [player]);
  const effStats = useMemo(() => getEffectiveStats(player), [player]);
  const der = useMemo(() => getDerivedStats(player), [player]);
  const live = useMemo(() => getLiveCombatStats('player', combat.effects, player), [combat.effects, player]);

  const combatJutsus = useMemo(
    () =>
      player.jutsus
        .map((id) => allJ.find((j) => j.id === id))
        .filter((j): j is JutsuDef => Boolean(j && !j.utility && j.category !== 'reaction')),
    [player.jutsus, allJ]
  );

  // Keyboard shortcuts: 1 = Arma base, 2-9 = prime 8 tecniche nella barra unificata, ESC annulla puntamento
  useEffect(() => {
    if (combat.phase !== 'combat' || combat.pendingReaction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'Escape') {
        if (selectedActionId) {
          e.preventDefault();
          onSelectAction(null);
        }
        return;
      }
      if (isAnimating) return;
      const slotNum = parseInt(e.key, 10);
      if (!(slotNum >= 1 && slotNum <= 9)) return;
      const budget = combat.turnBudget;

      if (slotNum === 1) {
        if (budget.paLeft < 2) return;
        e.preventDefault();
        onSelectAction(selectedActionId === 'basic_atk' ? null : 'basic_atk');
        return;
      }
      const j = combatJutsus[slotNum - 2];
      if (!j) return;
      const info = getJutsuStats(j, effStats, player.jutsuLevels);
      const cd = combat.cooldowns[j.id] || 0;
      const isSelf = ['buff', 'heal', 'toggle'].includes(j.category);
      const isNaraCombo = combat.maintenance?.id === 'na_1' && j.id === 'na_2';
      const dis =
        budget.paLeft < info.finalPa ||
        cd > 0 ||
        player.chakra < info.finalChakra ||
        (!isSelf && (live.isImmobile || Boolean(combat.maintenance)) && !isNaraCombo);
      if (dis) return;
      e.preventDefault();
      if (isSelf) {
        onUseBonus(j.id);
      } else {
        onSelectAction(selectedActionId === j.id ? null : j.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    combat.phase,
    combat.pendingReaction,
    combat.turnBudget,
    combat.cooldowns,
    combat.maintenance,
    isAnimating,
    selectedActionId,
    combatJutsus,
    effStats,
    player.jutsuLevels,
    player.chakra,
    live.isImmobile,
    onSelectAction,
    onUseBonus,
  ]);

  // 1) Reaction Interruption Window (2 PA borrowed from next turn)
  if (combat.pendingReaction) {
    const pr = combat.pendingReaction;
    const readyReacts = player.jutsus
      .map((id) => allJ.find((j) => j.id === id))
      .filter(
        (j): j is JutsuDef =>
          Boolean(j) &&
          j!.category === 'reaction' &&
          !(combat.cooldowns[j!.id] > 0) &&
          player.chakra >= getJutsuStats(j!, effStats, player.jutsuLevels).finalChakra
      );

    return (
      <div className="rounded-xl bg-[#102e33] border border-teal-400/70 p-4 text-teal-50 shadow-2xl">
        <div className="flex items-center gap-2 font-display font-bold text-base mb-1.5">
          <ShieldAlert className="w-5 h-5 text-teal-200" />
          Finestra di Reazione · Turno di {pr.enemyName}
        </div>
        <p className="text-sm text-teal-100/90 mb-3">
          <strong>{pr.enemyName}</strong> sta per colpirti con <strong>{pr.attackName}</strong>.
          Attivare una Reazione consuma <strong>2 PA in prestito dal prossimo turno</strong>.
        </p>
        <div className="flex flex-wrap gap-2">
          {readyReacts.map((r) => {
            const info = getJutsuStats(r, effStats, player.jutsuLevels);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onChooseReaction(r.id)}
                className="whitespace-nowrap shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-600 border border-teal-200 text-white text-sm font-bold cursor-pointer tabular-nums"
              >
                <IconBadge raw={r.name} size={20} />
                <span>
                  {r.name} (−2 PA prox. · −{info.finalChakra} PC)
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onChooseReaction('none')}
            className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-lg bg-[#1d242e] hover:bg-[#2a3442] border border-slate-500 text-slate-100 text-sm font-semibold cursor-pointer"
          >
            Subisci il colpo (risparmia PA/PC)
          </button>
        </div>
      </div>
    );
  }

  // 2) Exploration / Dialogue / Skill Check Stage
  if (combat.phase === 'stage' && combat.missionData) {
    const st = combat.missionData.stages[combat.stageIndex];
    const utilityJutsus = player.jutsus
      .map((id) => allJ.find((j) => j.id === id))
      .filter((j): j is JutsuDef => Boolean(j && j.utility));

    return (
      <div className="rounded-xl bg-[#14181e] border border-[#3a4654] p-4 flex flex-col gap-3 text-slate-100 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sky-300 font-semibold text-sm">
            <Compass className="w-4 h-4" />
            <span>
              Tappa {combat.stageIndex + 1}/{combat.missionData.stages.length} · {st?.location}
            </span>
          </div>
          {st?.type === 'skill_check' && (
            <span className="text-xs font-bold text-amber-200 tabular-nums">
              Prova {st.statLabel} · CD {st.dc}
            </span>
          )}
        </div>

        {utilityJutsus.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400">Tecniche di esplorazione:</span>
            {utilityJutsus.map((u) => {
              const active = selectedUtility === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelectedUtility(active ? 'none' : u.id)}
                  className={`whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer tabular-nums border transition ${
                    active
                      ? 'bg-sky-700 border-sky-300 text-white'
                      : 'bg-[#1e252f] border-slate-600 text-sky-100 hover:bg-[#2a3340]'
                  }`}
                >
                  {u.name} (−{u.chakra} PC · +{u.utilityBonus})
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {st?.type === 'dialogue' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onStageStep({ topic: 'ask', actionText: customText, utilityJutsuId: selectedUtility });
                  setCustomText('');
                  setSelectedUtility('none');
                }}
                className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-lg bg-[#232b36] hover:bg-[#2e3947] border border-slate-500 text-slate-100 text-xs font-bold cursor-pointer"
              >
                Chiedi Informazioni
              </button>
              <button
                type="button"
                onClick={() => {
                  onStageStep({ topic: 'persuade', actionText: customText, utilityJutsuId: selectedUtility });
                  setCustomText('');
                  setSelectedUtility('none');
                }}
                className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 border border-emerald-400/60 text-emerald-50 text-xs font-bold cursor-pointer"
              >
                Persuadi (−10% Res. Nemica)
              </button>
              <button
                type="button"
                onClick={() => {
                  onStageStep({ topic: 'threaten', actionText: customText, utilityJutsuId: selectedUtility });
                  setCustomText('');
                  setSelectedUtility('none');
                }}
                className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-lg bg-red-900 hover:bg-red-800 border border-red-400/60 text-red-50 text-xs font-bold cursor-pointer"
              >
                Minaccia (Avvia Scontro)
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onStageStep({ actionText: customText, utilityJutsuId: selectedUtility });
                setCustomText('');
                setSelectedUtility('none');
              }}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 border border-emerald-300 text-white text-sm font-bold cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Esegui Prova e Prosegui
            </button>
          )}
        </div>

        <input
          type="text"
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          placeholder="Nota o battuta facoltativa del tuo shinobi..."
          className="bg-[#0e1217] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
        />
      </div>
    );
  }

  // 3) Dark Dofus/Wakfu Turn Timeline + Unified Resource Panel & Hotbar (6 PA / 3 PM, NO Bonus Action)
  if (combat.phase !== 'combat') return null;

  const budget = combat.turnBudget;
  const paLeft = budget.paLeft;
  const paMax = budget.paMax || BASE_PA;
  const paDebtNext = budget.paDebtNextTurn || 0;
  const paDebtCurrent = budget.paDebtCurrent || 0;
  const moveLeftCells = getPlayerRemainingMoveCells(player, combat);
  const itemLeft = budget.usedItem ? 0 : 1;
  const flashStepCost = der.armorBase.id === 'outfit_cloak' ? 8 : 10;
  const canDash = !isAnimating && !live.isImmobile && paLeft >= 2;
  const flashCd = combat.cooldowns.flash_step || 0;
  const canFlash = !isAnimating && flashCd <= 0 && moveLeftCells >= 2 && player.chakra >= flashStepCost;

  const wepNames = der.eqWeapons.length > 0 ? der.eqWeapons.map((w) => w.name).join(' + ') : 'Mani Nude';
  const primaryWepRaw = der.eqWeapons[0]?.name || 'taijutsu';
  const rawWepR = der.eqWeapons.length > 0 ? Math.max(...der.eqWeapons.map((w) => w.maxRange || 2)) : 2;
  const effWepR = rawWepR > 2 && combat.playerKunaiAmmo <= 0 ? 2 : rawWepR;
  const liveWepR = live.isBlinded && effWepR > 4 ? 4 : effWepR;
  const liveWepCells = Math.max(1, Math.floor(liveWepR / CELL_METERS) - (live.rangePenalty > 0 && effWepR > 2 ? live.rangePenalty : 0));
  const basicBase = Math.max(5, Math.round(4 + (der.weaponDmgBonus || 2)));
  const basicPreviewDmg = computeFinalDamage({
    baseDmg: basicBase,
    offStat: effStats.mnd,
    affinityPct: 0,
    resistPct: 0,
    isCrit: false,
  });
  const wepEffectNotes = der.eqWeapons.map((w) => w.effect).filter((x) => x && x !== 'Nessuno');
  const playerEffects = combat.effects.filter((e) => e.target === 'player');

  const aliveEnemies = combat.enemies.filter((e) => e.hp > 0);
  const focusEnemy = aliveEnemies.find((e) => e.id === selectedTargetId) || aliveEnemies[0];
  const distToFocusCells = focusEnemy
    ? getGridDistanceCells(combat.playerPos, { x: focusEnemy.gx, y: focusEnemy.gy })
    : 0;

  const livingTimeline = combat.turnOrder.filter((entry) => {
    if (entry.side === 'player') return player.hp > 0;
    return aliveEnemies.some((e) => e.id === entry.id);
  });

  const activeName =
    activeTurnId === 'player'
      ? player.name
      : combat.enemies.find((e) => e.id === activeTurnId)?.name || player.name;

  const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));
  const cpPct = Math.max(0, Math.min(100, Math.round((player.chakra / Math.max(1, player.maxChakra)) * 100)));

  return (
    <div className="relative flex flex-col gap-1.5 w-full select-none">
      {/* Unified Dark Wakfu-style Floating Hover Tooltip */}
      {(hoveredJutsu || simpleTooltip) && (
        <div className="pointer-events-none absolute -top-2 right-2 -translate-y-full z-40 w-[336px] max-w-[92vw]">
          {hoveredJutsu ? (
            <JutsuDetailCard
              player={player}
              jutsu={hoveredJutsu}
              cooldownLeft={combat.cooldowns[hoveredJutsu.id] || 0}
              isBlinded={live.isBlinded}
              compact
            >
              <JutsuAnimPreview player={player} jutsu={hoveredJutsu} compact />
            </JutsuDetailCard>
          ) : simpleTooltip ? (
            <div className="rounded-lg bg-[#14181e]/97 border border-[#3a4654] text-slate-100 shadow-2xl p-2.5 flex flex-col gap-2">
              <div className="border-b border-slate-700/70 pb-1.5">
                <div className="font-display font-bold text-sm text-slate-50 leading-tight">
                  {simpleTooltip.title}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                  {simpleTooltip.subtitle}
                </div>
              </div>
              {simpleTooltip.showSingleSvg && simpleTooltip.rangeLabel && (
                <div className="flex items-center justify-between gap-2 rounded-md bg-[#1b212a] border border-slate-700/80 px-2.5 py-1.5">
                  <span className="text-[11px] font-bold text-sky-200 tabular-nums">
                    {simpleTooltip.rangeLabel} · LoS: Sì
                  </span>
                  <AreaPatternSvg spec={null} size="sm" accent="cyan" />
                </div>
              )}
              <ul className="flex flex-col gap-1 text-[11px] leading-snug text-slate-200 tabular-nums">
                {simpleTooltip.details.map((line, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1.5 w-1 h-1 rounded-full bg-slate-400 shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}

      {/* Turn Order Portrait Hover Inspection Panel */}
      {hoveredPortrait && (
        <div className="pointer-events-none absolute -top-2 left-2 -translate-y-full z-40">
          <TokenInspectCard
            side={hoveredPortrait.side}
            player={player}
            enemy={
              hoveredPortrait.side === 'enemy'
                ? aliveEnemies.find((e) => e.id === hoveredPortrait.id) || null
                : null
            }
            combat={combat}
          />
        </div>
      )}

      {/* TURN ORDER TIMELINE STRIP */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#14181e] border border-[#323d4a] shadow-lg">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <div className="shrink-0 w-10 h-11 rounded-md bg-[#1d242d] border border-[#3e4c5c] flex flex-col items-center justify-center leading-none tabular-nums">
            <span className="text-[9px] text-slate-400 font-semibold">Rnd</span>
            <span className="text-sm font-bold text-amber-300 mt-0.5">{combat.round}</span>
          </div>

          {livingTimeline.map((entry, idx) => {
            const isActive = entry.id === activeTurnId;
            const isPlayer = entry.side === 'player';
            const enemyObj = !isPlayer ? aliveEnemies.find((e) => e.id === entry.id) : null;
            const hpPctE = isPlayer
              ? Math.max(2, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)))
              : enemyObj
              ? Math.max(2, Math.min(100, Math.round((enemyObj.hp / Math.max(1, enemyObj.maxHp)) * 100)))
              : 0;
            const isFocusedEnemy = !isPlayer && entry.id === focusEnemy?.id;

            const unitEffects = combat.effects.filter((e) =>
              isPlayer ? e.target === 'player' : e.target === 'enemy' && e.targetId === entry.id
            );

            return (
              <div
                key={`${entry.id}-${idx}`}
                className="relative shrink-0 flex flex-col items-center gap-0.5"
                onMouseEnter={() => setHoveredPortrait({ side: entry.side, id: entry.id })}
                onMouseLeave={() => setHoveredPortrait(null)}
              >
                <button
                  type="button"
                  onClick={!isPlayer ? () => onSelectEnemy(entry.id) : undefined}
                  className={`relative w-11 h-12 rounded-md flex items-end justify-center overflow-hidden transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-b from-amber-300/25 to-[#222933] border-2 border-amber-300 -translate-y-0.5 shadow-[0_3px_10px_rgba(251,191,36,0.4)]'
                      : isFocusedEnemy
                      ? 'bg-[#282220] border border-orange-400/90'
                      : isPlayer
                      ? 'bg-[#1a2835] border border-sky-500/70 hover:border-sky-300'
                      : 'bg-[#2b1d20] border border-rose-500/60 hover:border-rose-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-1 text-[9px] font-bold tabular-nums leading-none ${
                      isActive ? 'text-amber-100' : 'text-slate-300'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="absolute left-0.5 bottom-1 top-3.5 w-1 rounded-sm bg-black/70 overflow-hidden flex flex-col justify-end">
                    <span
                      className={
                        isPlayer
                          ? 'bg-emerald-400 w-full transition-[height] duration-300'
                          : 'bg-red-500 w-full transition-[height] duration-300'
                      }
                      style={{ height: `${hpPctE}%` }}
                    />
                  </span>
                  <div className="pl-1 pb-0.5">
                    {isPlayer ? (
                      <PlayerPortraitIcon player={player} size={32} />
                    ) : enemyObj ? (
                      <EnemyPortraitIcon role={enemyObj.role} element={enemyObj.element} size={32} />
                    ) : null}
                  </div>
                </button>
                {unitEffects.length > 0 && (
                  <ActiveStatusBar effects={unitEffects.slice(0, 3)} compact className="justify-center" />
                )}
              </div>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-3 text-[11px] text-slate-300 tabular-nums shrink-0 pr-1">
          <span>
            Turno:{' '}
            <strong className={activeTurnId === 'player' ? 'text-sky-300' : 'text-rose-300'}>
              {activeName}
            </strong>
          </span>
          {focusEnemy && (
            <span className="inline-flex items-center gap-1 text-orange-300">
              <Crosshair className="w-3.5 h-3.5" />
              <strong>{focusEnemy.name}</strong> · {distToFocusCells}c
            </span>
          )}
          <span className="text-slate-400">
            Fis: <strong className="text-slate-100">{live.physDefPct}%</strong>
          </span>
          <span className="text-violet-300">
            Ment: <strong>{live.mentalRes}</strong>
          </span>
          <span className="text-amber-300">
            Crit: <strong>{live.critPct}%</strong>
          </span>
        </div>
      </div>

      {/* UNIFIED DARK DOFUS/WAKFU BOTTOM BAR: Resource Panel | Single Ability Bar (1-9) | Fine Turno */}
      <div className="rounded-xl bg-[#14181e] border border-[#3a4654] shadow-2xl p-2.5 grid grid-cols-1 lg:grid-cols-[minmax(240px,0.78fr)_minmax(360px,2fr)_auto] gap-3 items-stretch">
        {/* 1. RISORSE (PV, PC, PA con debito, PM) */}
        <div className="flex flex-col justify-center gap-2 rounded-lg bg-[#1a2029] border border-[#2d3846] px-3 py-2 tabular-nums">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-400 fill-rose-500/30 shrink-0" />
              <div className="relative flex-1 h-4 rounded-sm bg-[#0c1015] border border-rose-500/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-600 via-rose-500 to-emerald-500 transition-[width] duration-300"
                  style={{ width: `${hpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-between px-1.5 text-[10px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  <span>PV</span>
                  <span>
                    {player.hp} / {player.maxHp}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-sky-400 fill-sky-400/30 shrink-0" />
              <div className="relative flex-1 h-4 rounded-sm bg-[#0c1015] border border-sky-500/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-700 via-sky-500 to-cyan-400 transition-[width] duration-300"
                  style={{ width: `${cpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-between px-1.5 text-[10px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  <span>PC</span>
                  <span>
                    {player.chakra} / {player.maxChakra}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Dedicated PA & PM counters (NO Bonus Action) */}
          <div className="grid grid-cols-2 gap-1.5">
            <div
              title={`Punti Azione: ${paLeft}/${paMax}${paDebtCurrent > 0 ? ` (Debito attuale: -${paDebtCurrent} PA)` : ''}${paDebtNext > 0 ? ` (Debito prossimo turno: -${paDebtNext} PA)` : ''}`}
              className={`rounded-md border px-2 py-1.5 flex items-center justify-center gap-1.5 leading-none ${
                paLeft > 0
                  ? 'bg-sky-950/90 border-sky-400/90 text-sky-100'
                  : 'bg-[#11151b] border-slate-700/70 text-slate-500'
              }`}
            >
              <Star className={`w-4 h-4 shrink-0 ${paLeft > 0 ? 'text-amber-300 fill-amber-300' : 'text-slate-600'}`} />
              <div className="flex flex-col">
                <span className="text-xs font-black">
                  {paLeft}/{paMax}
                  {paDebtNext > 0 && (
                    <span className="ml-1 text-[9.5px] text-purple-300 font-bold">
                      (−{paDebtNext})
                    </span>
                  )}
                </span>
                <span className="text-[8.5px] font-semibold opacity-80">
                  {paDebtNext > 0
                    ? `PA · deb. prox`
                    : paDebtCurrent > 0
                    ? `PA · deb. −${paDebtCurrent}`
                    : 'PA'}
                </span>
              </div>
            </div>

            <div
              title={`Punti Movimento: ${moveLeftCells} caselle percorribili (1 PM = 1 casella)`}
              className={`rounded-md border px-2 py-1.5 flex items-center justify-center gap-1.5 leading-none ${
                moveLeftCells > 0
                  ? 'bg-emerald-950/90 border-emerald-400/90 text-emerald-100'
                  : 'bg-[#11151b] border-slate-700/70 text-slate-500'
              }`}
            >
              <Footprints className={`w-4 h-4 shrink-0 ${moveLeftCells > 0 ? 'text-emerald-300' : 'text-slate-600'}`} />
              <div className="flex flex-col">
                <span className="text-xs font-black">{moveLeftCells}</span>
                <span className="text-[8.5px] font-semibold opacity-80">PM</span>
              </div>
            </div>
          </div>

          {playerEffects.length > 0 && (
            <div className="flex items-center gap-1.5 pt-1 border-t border-slate-700/60">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">Stati</span>
              <ActiveStatusBar effects={playerEffects} />
            </div>
          )}
        </div>

        {/* 2. BARRA UNIFICATA ABILITÀ (Shortcuts 1-9, nessuna Azione Bonus) */}
        <div className="flex items-center gap-1.5 flex-wrap content-center min-w-0 px-0.5">
          {/* Slot 1: Attacco Arma (2 PA / 0 PC / Bukijutsu) */}
          {(() => {
            const isSelected = selectedActionId === 'basic_atk';
            const dis = isAnimating || paLeft < 2;
            return (
              <button
                type="button"
                disabled={dis}
                onMouseEnter={() => {
                  setHoveredJutsu(null);
                  setSimpleTooltip({
                    title: wepNames,
                    subtitle: '2 PA · 0 PC · Bukijutsu',
                    rangeLabel: `Singolo 1–${liveWepCells}`,
                    showSingleSvg: true,
                    details: [
                      `Danno stimato (0% res.): ${basicPreviewDmg} PV · Critico ${live.critPct}% (×1.35)`,
                      'Colpisce al 100% entro portata e LoS (ridotto da Res. Fisica %).',
                      ...(rawWepR > 2 ? [`Munizioni Kunai: ${combat.playerKunaiAmmo}`] : []),
                      ...wepEffectNotes,
                    ],
                    accent: 'red',
                  });
                }}
                onMouseLeave={() => setSimpleTooltip(null)}
                onClick={() => onSelectAction(isSelected ? null : 'basic_atk')}
                aria-label={wepNames}
                className={`relative w-12 h-12 rounded-md flex items-center justify-center border transition shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#3b2626] border-sky-300 ring-2 ring-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.85)]'
                    : 'bg-[#221c1e] hover:bg-[#382729] border-rose-500/75'
                } disabled:opacity-30 disabled:cursor-not-allowed`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-bold text-slate-300/90 leading-none">
                  1
                </span>
                <span className="absolute top-0.5 right-0.5 text-[7.5px] font-black text-amber-300 bg-[#0c1015]/85 px-0.5 rounded leading-tight">
                  2PA
                </span>
                <IconBadge raw={primaryWepRaw} size={26} />
                <span className="absolute bottom-0 right-0.5 text-[8px] font-bold text-emerald-300 bg-[#0c1015]/90 px-0.5 rounded leading-tight tabular-nums">
                  {rawWepR > 2 ? `K${combat.playerKunaiAmmo}` : '0'}
                </span>
              </button>
            );
          })()}

          {/* Unified Technique Slots (2-9 shortcuts) */}
          {combatJutsus.map((j, idx) => {
            const info = getJutsuStats(j, effStats, player.jutsuLevels);
            const cd = combat.cooldowns[j.id] || 0;
            const isSelf = ['buff', 'heal', 'toggle'].includes(j.category);
            const isNaraCombo = combat.maintenance?.id === 'na_1' && j.id === 'na_2';
            const noPa = paLeft < info.finalPa;
            const noPc = player.chakra < info.finalChakra;
            const dis =
              isAnimating ||
              noPa ||
              cd > 0 ||
              noPc ||
              (!isSelf && (live.isImmobile || Boolean(combat.maintenance)) && !isNaraCombo);
            const isSelected = selectedActionId === j.id;
            const hotkeyLabel = idx + 2 <= 9 ? String(idx + 2) : null;
            const borderCls =
              isSelected
                ? 'bg-[#1c3245] border-sky-300 ring-2 ring-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.85)]'
                : j.type === 'gen'
                ? 'bg-[#261d33] hover:bg-[#3a2a50] border-fuchsia-400/75'
                : isSelf
                ? j.category === 'heal'
                  ? 'bg-[#192b24] hover:bg-[#234236] border-emerald-400/75'
                  : 'bg-[#2a2318] hover:bg-[#3f3420] border-amber-400/75'
                : 'bg-[#251e22] hover:bg-[#3c272c] border-red-400/75';
            return (
              <button
                key={j.id}
                type="button"
                disabled={dis}
                onMouseEnter={() => {
                  setSimpleTooltip(null);
                  setHoveredJutsu(j);
                }}
                onMouseLeave={() => setHoveredJutsu(null)}
                onClick={() => (isSelf ? onUseBonus(j.id) : onSelectAction(isSelected ? null : j.id))}
                aria-label={j.name}
                className={`relative w-12 h-12 rounded-md flex items-center justify-center border transition shrink-0 cursor-pointer ${borderCls} disabled:opacity-30 disabled:cursor-not-allowed`}
              >
                {hotkeyLabel && (
                  <span className="absolute top-0.5 left-1 text-[8px] font-bold text-slate-300/90 leading-none tabular-nums">
                    {hotkeyLabel}
                  </span>
                )}
                <span
                  className={`absolute top-0.5 right-0.5 text-[7.5px] font-black px-0.5 rounded bg-[#0c1015]/85 leading-tight tabular-nums ${
                    noPa ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {info.finalPa}PA
                </span>
                <IconBadge raw={j.name} size={26} />
                {cd > 0 && (
                  <span className="absolute inset-0 bg-[#0b0e12]/82 rounded-md flex items-center justify-center text-sm font-black text-amber-300 tabular-nums">
                    {cd}
                  </span>
                )}
                <span
                  className={`absolute bottom-0 right-0.5 text-[8px] font-bold px-0.5 rounded bg-[#0c1015]/90 leading-tight tabular-nums ${
                    noPc ? 'text-red-400' : 'text-cyan-200'
                  }`}
                >
                  {info.finalChakra}
                </span>
              </button>
            );
          })}

          <span className="w-px h-8 bg-slate-700/80 mx-0.5 shrink-0" />

          {/* Movement Utilities: Scatto (2 PA -> +2 PM) & Dislocazione (2 PM + 10 PC) */}
          <button
            type="button"
            disabled={!canDash}
            onMouseEnter={() => {
              setHoveredJutsu(null);
              setSimpleTooltip({
                title: 'Scatto',
                subtitle: '2 PA · 0 PC',
                details: ['Aggiunge +2 PM immediati nel turno corrente.'],
                accent: 'emerald',
              });
            }}
            onMouseLeave={() => setSimpleTooltip(null)}
            onClick={onDash}
            aria-label="Scatto"
            className="relative w-12 h-12 rounded-md bg-[#192822] hover:bg-[#233c32] border border-emerald-400/75 text-emerald-200 flex items-center justify-center transition disabled:opacity-30 disabled:cursor-not-allowed shrink-0 cursor-pointer"
          >
            <span className="absolute top-0.5 right-0.5 text-[7.5px] font-black text-amber-300 bg-[#0c1015]/85 px-0.5 rounded leading-tight">
              2PA
            </span>
            <Footprints className="w-5 h-5" />
            <span className="absolute bottom-0 right-0.5 text-[8px] font-bold bg-[#0c1015]/90 text-emerald-200 px-0.5 rounded leading-tight">
              +2PM
            </span>
          </button>

          <button
            type="button"
            disabled={!canFlash}
            onMouseEnter={() => {
              setHoveredJutsu(null);
              setSimpleTooltip({
                title: 'Dislocazione Istantanea',
                subtitle: `2 PM · ${flashStepCost} PC · Ricarica 3t${flashCd > 0 ? ` (att. ${flashCd})` : ''}`,
                details: [
                  '+3 caselle e sganciamento libero dal contatto.',
                  'Tecnica di movimento rapido alimentata a PM.',
                ],
                accent: 'amber',
              });
            }}
            onMouseLeave={() => setSimpleTooltip(null)}
            onClick={() => onUseBonus('flash_step')}
            aria-label="Dislocazione Istantanea"
            className="relative w-12 h-12 rounded-md bg-[#2b2218] hover:bg-[#413221] border border-orange-400/75 text-orange-200 flex items-center justify-center transition disabled:opacity-30 disabled:cursor-not-allowed shrink-0 cursor-pointer"
          >
            <span className="absolute top-0.5 right-0.5 text-[7.5px] font-black text-emerald-300 bg-[#0c1015]/85 px-0.5 rounded leading-tight">
              2PM
            </span>
            <Wind className="w-5 h-5" />
            {flashCd > 0 ? (
              <span className="absolute inset-0 flex items-center justify-center rounded-md bg-[#0b0e12]/82 text-sm font-black text-amber-200 tabular-nums">
                {flashCd}
              </span>
            ) : (
              <span className="absolute bottom-0 right-0.5 text-[8px] font-bold bg-[#0c1015]/90 text-cyan-200 px-0.5 rounded tabular-nums leading-tight">
                {flashStepCost}
              </span>
            )}
          </button>

          <span className="w-px h-8 bg-slate-700/80 mx-0.5 shrink-0" />

          {/* Consumables */}
          {CONSUMABLE_CATALOG.map((item) => {
            const qty = player.backpack[item.id] || 0;
            const dis = isAnimating || !itemLeft || qty <= 0;
            return (
              <button
                key={item.id}
                type="button"
                disabled={dis}
                onMouseEnter={() => {
                  setHoveredJutsu(null);
                  setSimpleTooltip({
                    title: item.name,
                    subtitle: `Oggetto · Zaino: ${qty}`,
                    details: [item.desc, 'Limite: 1 oggetto per turno (0 PA).'],
                    accent: 'sky',
                  });
                }}
                onMouseLeave={() => setSimpleTooltip(null)}
                onClick={() => onUseItem(item.id)}
                aria-label={item.name}
                className="relative w-12 h-12 rounded-md bg-[#18232a] hover:bg-[#223440] border border-cyan-500/70 flex items-center justify-center transition disabled:opacity-25 disabled:cursor-not-allowed shrink-0 cursor-pointer"
              >
                <IconBadge raw={item.name} size={24} />
                <span className="absolute bottom-0 right-0.5 text-[8px] font-bold bg-[#0c1015]/90 text-amber-200 px-1 rounded tabular-nums leading-tight">
                  {qty}
                </span>
              </button>
            );
          })}
        </div>

        {/* 3. FINE TURNO */}
        <div className="flex flex-col items-center justify-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isAnimating}
            onClick={onEndTurn}
            className="whitespace-nowrap shrink-0 h-full min-h-[72px] px-5 rounded-xl bg-gradient-to-b from-amber-400 via-amber-500 to-amber-700 hover:from-amber-300 hover:to-amber-600 border-2 border-amber-100 text-slate-950 font-display font-bold text-xs tracking-wide flex flex-col items-center justify-center gap-1 shadow-lg transition cursor-pointer disabled:opacity-50"
          >
            <SkipForward className="w-5 h-5 fill-current" />
            <span>{isAnimating ? 'Attendere...' : 'Fine Turno'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
