import { Droplets, Footprints, Heart, Shield, Star } from 'lucide-react';
import { STATUS_CATALOG } from '../game/items';
import {
  BASE_PA,
  CELL_METERS,
  ELEMENT_OFFICIAL_NAMES,
  getLiveCombatStats,
} from '../game/rules';
import type { ActiveEffect, CombatState, Enemy, Player } from '../game/types';

interface TokenInspectCardProps {
  side: 'player' | 'enemy';
  player: Player;
  enemy?: Enemy | null;
  combat: CombatState;
  className?: string;
}

export function TokenInspectCard({
  side,
  player,
  enemy,
  combat,
  className = '',
}: TokenInspectCardProps) {
  const isPlayer = side === 'player';
  if (!isPlayer && !enemy) return null;

  const live = isPlayer
    ? getLiveCombatStats('player', combat.effects, player)
    : getLiveCombatStats('enemy', combat.effects, player, { enemyObj: enemy! });

  const name = isPlayer ? player.name : enemy!.name;
  const sub = isPlayer
    ? `${player.rank} · Liv. ${player.level}`
    : `${enemy!.role || 'Avversario'} · Liv. ${enemy!.level}`;
  const hp = isPlayer ? player.hp : enemy!.hp;
  const maxHp = Math.max(1, isPlayer ? player.maxHp : enemy!.maxHp);
  const pc = isPlayer ? player.chakra : enemy!.chakra;
  const maxPc = Math.max(1, isPlayer ? player.maxChakra : enemy!.maxChakra);
  const pa = isPlayer
    ? combat.turnBudget.paLeft
    : enemy!.paLeft ?? BASE_PA;
  const paMax = isPlayer ? combat.turnBudget.paMax : BASE_PA;
  const pm = isPlayer
    ? Math.max(0, Math.round(live.speed / CELL_METERS) + (combat.turnBudget.bonusMoveCells || 0) - (combat.turnBudget.pmUsed || 0))
    : Math.max(0, Math.round(live.speed / CELL_METERS));

  const effects: ActiveEffect[] = combat.effects.filter((e) =>
    isPlayer ? e.target === 'player' : e.target === 'enemy' && e.targetId === enemy!.id
  );

  const hpPct = Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)));
  const pcPct = Math.max(0, Math.min(100, Math.round((pc / maxPc) * 100)));

  return (
    <div
      className={`pointer-events-none w-[238px] rounded-lg bg-[#11161d]/96 border ${
        isPlayer ? 'border-sky-400/70' : 'border-rose-400/70'
      } text-slate-100 shadow-2xl p-2.5 flex flex-col gap-2 text-[10px] tabular-nums backdrop-blur-sm ${className}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-700/70 pb-1">
        <div className="min-w-0">
          <div className="font-display text-xs font-bold text-slate-50 leading-tight truncate">
            {name}
          </div>
          <div className="text-[9.5px] text-slate-400 truncate">{sub}</div>
        </div>
        <div className="flex items-center gap-1 shrink-0 font-bold">
          <span className="inline-flex items-center gap-0.5 rounded bg-sky-950/90 border border-sky-500/60 px-1 py-0.5 text-sky-200">
            <Star className="w-2.5 h-2.5 text-amber-300 fill-amber-300" />
            {pa}/{paMax}
          </span>
          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 px-1 py-0.5 text-emerald-200">
            <Footprints className="w-2.5 h-2.5" />
            {pm}
          </span>
        </div>
      </div>

      {/* PV & PC bars */}
      <div className="flex flex-col gap-1">
        <div className="relative h-3.5 rounded-sm bg-[#090d12] border border-rose-500/40 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-red-600 to-rose-400"
            style={{ width: `${hpPct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-between px-1.5 text-[9.5px] font-bold text-white drop-shadow">
            <span className="inline-flex items-center gap-0.5">
              <Heart className="w-2.5 h-2.5 fill-current" /> PV
            </span>
            <span>
              {hp}/{maxHp}
            </span>
          </span>
        </div>
        <div className="relative h-3.5 rounded-sm bg-[#090d12] border border-sky-500/40 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-700 to-cyan-400"
            style={{ width: `${pcPct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-between px-1.5 text-[9.5px] font-bold text-white drop-shadow">
            <span className="inline-flex items-center gap-0.5">
              <Droplets className="w-2.5 h-2.5 fill-current" /> PC
            </span>
            <span>
              {pc}/{maxPc}
            </span>
          </span>
        </div>
      </div>

      {/* Defense mini-badges */}
      <div className="flex flex-col gap-1 pt-0.5 border-t border-slate-700/60">
        <div className="flex items-center gap-1.5">
          <span className="flex-1 inline-flex items-center justify-between rounded bg-slate-800/90 border border-slate-600/70 px-1.5 py-0.5">
            <span className="inline-flex items-center gap-0.5 text-slate-300">
              <Shield className="w-2.5 h-2.5" /> Fis.
            </span>
            <strong className="text-slate-100">{live.physDefPct}%</strong>
          </span>
          <span className="flex-1 inline-flex items-center justify-between rounded bg-violet-950/75 border border-violet-500/50 px-1.5 py-0.5">
            <span className="text-violet-200">Ment.</span>
            <strong className="text-violet-100">{live.mentalRes}</strong>
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1 text-[8.5px] font-bold text-center">
          <span className="rounded bg-orange-950/80 border border-orange-500/45 py-0.5 text-orange-200" title={ELEMENT_OFFICIAL_NAMES.Fuoco}>
            K {live.resists.Fuoco}%
          </span>
          <span className="rounded bg-sky-950/80 border border-sky-500/45 py-0.5 text-sky-200" title={ELEMENT_OFFICIAL_NAMES.Acqua}>
            S {live.resists.Acqua}%
          </span>
          <span className="rounded bg-amber-950/80 border border-amber-500/45 py-0.5 text-amber-200" title={ELEMENT_OFFICIAL_NAMES.Terra}>
            D {live.resists.Terra}%
          </span>
          <span className="rounded bg-violet-950/80 border border-violet-500/45 py-0.5 text-violet-200" title={ELEMENT_OFFICIAL_NAMES.Fulmine}>
            R {live.resists.Fulmine}%
          </span>
          <span className="rounded bg-emerald-950/80 border border-emerald-500/45 py-0.5 text-emerald-200" title={ELEMENT_OFFICIAL_NAMES.Vento}>
            F {live.resists.Vento}%
          </span>
        </div>
      </div>

      {/* Active statuses with duration */}
      {effects.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-700/60">
          {effects.map((ef) => {
            const st = ef.statusId ? STATUS_CATALOG[ef.statusId] : null;
            const label = st ? st.short : (ef.name || 'Effetto').split(' ')[0];
            return (
              <span
                key={ef.id}
                className="inline-flex items-center gap-1 rounded bg-slate-800/95 border border-slate-600/80 px-1.5 py-0.5 text-[8.5px] font-semibold text-amber-200"
              >
                <span>{label}</span>
                <span className="text-slate-400">{ef.rounds}t</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
