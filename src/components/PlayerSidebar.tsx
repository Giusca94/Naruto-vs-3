import { Backpack, Compass, Dumbbell, Droplets, Heart, Settings, Shield, Sparkles, UtensilsCrossed } from 'lucide-react';
import {
  BASE_PA,
  computeCurrentWeight,
  getAvailableElementUnlocks,
  getDerivedStats,
  getMaxCarryWeight,
} from '../game/rules';
import type { Player, VillageTab } from '../game/types';
import { IconBadge } from './IconBadge';
import { PaperDoll } from './PaperDoll';
import { RyoIcon } from './RyoIcon';

interface PlayerSidebarProps {
  player: Player;
  activeTab: VillageTab;
  onNavigate: (tab: VillageTab) => void;
  onTestLevelUp?: () => void;
  onTestAddRyo?: () => void;
}

export function PlayerSidebar({
  player,
  activeTab,
  onNavigate,
  onTestLevelUp,
  onTestAddRyo,
}: PlayerSidebarProps) {
  const der = getDerivedStats(player);
  const curW = computeCurrentWeight(player);
  const maxW = getMaxCarryWeight(player);
  const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));
  const chPct = Math.max(0, Math.min(100, Math.round((player.chakra / Math.max(1, player.maxChakra)) * 100)));
  const expPct = Math.max(0, Math.min(100, Math.round((player.exp / Math.max(1, player.nextExp)) * 100)));
  const wepLabel = der.eqWeapons.length > 0 ? der.eqWeapons.map((w) => w.name).join(' + ') : 'Mani Nude';
  const elementUnlocks = getAvailableElementUnlocks(player);

  return (
    <aside className="panel-parchment rounded-xl p-4 flex flex-col gap-3.5 h-fit">
      {/* MUCH larger bright character portrait */}
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="w-full h-[380px] sm:h-[420px] rounded-xl bg-gradient-to-b from-[#fffdf7] via-[#f1e4c9] to-[#dfca9f] border-2 border-[#b8986b] overflow-hidden shadow-inner p-2">
          <PaperDoll look={player.look} village={player.village} objectPosition="center" />
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold text-[#2b1c12] leading-tight">{player.name}</h2>
          <p className="text-xs font-semibold text-[#7c2d12] mt-0.5 tabular-nums">
            {player.rank} · Liv. {player.level} · {BASE_PA} PA / {der.moveCells} PM
          </p>
        </div>
      </div>

      {/* Emblems */}
      <div className="flex flex-col gap-1.5 text-xs font-medium text-[#3b2818] border-y border-[#d2ba92] py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <IconBadge raw={player.village} size={18} />
          <span className="truncate">{player.village}</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <IconBadge raw={player.clanId} size={18} />
          <span className="truncate">{player.clanName}</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <IconBadge raw={player.element.split(' · ')[0]} size={18} />
          <span className="truncate">{player.element}</span>
        </div>
      </div>

      {/* Resource bars */}
      <div className="flex flex-col gap-2 text-xs tabular-nums">
        <div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-red-800 font-bold inline-flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 fill-red-500 text-red-700" />
              Vita (PV)
            </span>
            <strong className="text-[#2b1c12]">{player.hp} / {player.maxHp}</strong>
          </div>
          <div className="h-2.5 rounded-full bg-[#e4d4b7] overflow-hidden border border-red-300">
            <div className="h-full bg-gradient-to-r from-red-600 to-rose-500 transition-[width] duration-300" style={{ width: `${hpPct}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-sky-800 font-bold inline-flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 fill-sky-500 text-sky-700" />
              Chakra (PC)
            </span>
            <strong className="text-[#2b1c12]">{player.chakra} / {player.maxChakra}</strong>
          </div>
          <div className="h-2.5 rounded-full bg-[#e4d4b7] overflow-hidden border border-sky-300">
            <div className="h-full bg-gradient-to-r from-sky-600 to-cyan-500 transition-[width] duration-300" style={{ width: `${chPct}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between items-center mb-1 gap-2">
            <span className="text-amber-800 font-bold inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Esperienza
            </span>
            <div className="flex items-center gap-1.5">
              <strong className="text-[#2b1c12]">{player.exp} / {player.nextExp}</strong>
              {onTestLevelUp && (
                <button
                  type="button"
                  onClick={onTestLevelUp}
                  title="Aumenta subito di 1 livello per fare delle prove"
                  className="px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-[10px] font-bold leading-none transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  +1 Liv.
                </button>
              )}
            </div>
          </div>
          <div className="h-2.5 rounded-full bg-[#e4d4b7] overflow-hidden border border-amber-400">
            <div className="h-full bg-gradient-to-r from-amber-600 to-yellow-400 transition-[width] duration-300" style={{ width: `${expPct}%` }} />
          </div>
        </div>
      </div>

      {/* Key metrics with RyoIcon */}
      <div className="grid grid-cols-2 gap-2 text-xs tabular-nums bg-[#fffdf8] rounded-lg p-2.5 border border-[#ccb186]">
        <div>
          <span className="text-[#72563a] block text-[11px]">Denaro</span>
          <div className="flex items-center gap-1.5">
            <strong className="text-[#7c2d12] text-sm inline-flex items-center gap-1">
              <RyoIcon size={15} />
              {player.ryo}
            </strong>
            {onTestAddRyo && (
              <button
                type="button"
                onClick={onTestAddRyo}
                title="Aggiungi 500 Ryo per fare delle prove"
                className="px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-[10px] font-bold leading-none transition cursor-pointer whitespace-nowrap shrink-0"
              >
                +500
              </button>
            )}
          </div>
        </div>
        <div>
          <span className="text-[#72563a] block text-[11px]">Peso Zaino</span>
          <strong className="text-[#2b1c12] text-sm">{curW} / {maxW} kg</strong>
        </div>
        <div className="col-span-2 pt-1.5 border-t border-[#e5d5b7]">
          <span className="text-[#72563a] block text-[11px]">Equipaggiamento</span>
          <span className="text-[#2b1c12] font-medium leading-snug block truncate" title={`${der.armorBase.name} · ${wepLabel}`}>
            {der.armorBase.name} · {wepLabel}
          </span>
        </div>
      </div>

      {/* Quick navigation */}
      <nav className="flex flex-col gap-1.5">
        {[
          { id: 'map', label: 'Mappa Villaggio', icon: Compass },
          { id: 'food', label: 'Cucina e Ramen', icon: UtensilsCrossed },
          {
            id: 'training',
            label: 'Allenamento',
            icon: Dumbbell,
            badge:
              player.freePoints > 0 || elementUnlocks > 0
                ? [
                    player.freePoints > 0 ? `+${player.freePoints}` : '',
                    elementUnlocks > 0 ? `+${elementUnlocks} el.` : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                : '',
          },
          { id: 'inventory', label: 'Zaino e Deposito', icon: Backpack },
          { id: 'missions', label: 'Missioni', icon: Shield },
          { id: 'settings', label: 'Impostazioni', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id as VillageTab)}
              className={`whitespace-nowrap shrink-0 flex items-center justify-between px-3 py-2 rounded-md text-sm font-semibold transition border ${
                active
                  ? 'bg-[#8c2d19] border-[#5f1a0c] text-[#fff6e5]'
                  : 'bg-[#f4e7cb] hover:bg-[#e8d5ae] text-[#3a2717] border-[#cdb287]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {item.badge && (
                <span
                  className={`text-xs font-bold tabular-nums ${
                    active ? 'text-amber-200' : 'text-[#8c2d19]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
