import { useState } from 'react';
import { ArrowLeft, Droplets, Heart, Hospital, Sparkles, UtensilsCrossed } from 'lucide-react';
import { FOOD_CATALOG } from '../game/items';
import type { FoodItemDef, Player } from '../game/types';
import { RyoIcon } from './RyoIcon';

interface FoodShopViewProps {
  player: Player;
  onBack: () => void;
  onBuyFood: (food: FoodItemDef) => void;
  onFreeRest: () => void;
}

export function FoodShopView({ player, onBack, onBuyFood, onFreeRest }: FoodShopViewProps) {
  const [filter, setFilter] = useState<'all' | 'vita' | 'chakra' | 'combo'>('all');
  const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));
  const chPct = Math.max(0, Math.min(100, Math.round((player.chakra / Math.max(1, player.maxChakra)) * 100)));
  const isFull = player.hp >= player.maxHp && player.chakra >= player.maxChakra;

  const dishes = filter === 'all' ? FOOD_CATALOG : FOOD_CATALOG.filter((d) => d.category === filter);

  return (
    <section className="panel-parchment rounded-xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c9ab80] pb-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#2b1c12] flex items-center gap-2">
            <UtensilsCrossed className="w-6 h-6 text-[#8c2d19]" />
            Ramen Ichiraku e Cucina
          </h2>
          <p className="text-xs text-[#694d34] flex items-center gap-1.5 mt-0.5 tabular-nums">
            <RyoIcon size={15} />
            <span>
              Ryo disponibili: <strong className="text-[#7c2d12]">{player.ryo}</strong>
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#4a3624] hover:bg-[#5e452e] text-[#fff6e5] text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Torna alla Mappa
        </button>
      </div>

      {/* Live Vita & Chakra gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#fffdf8] border border-[#c9ab80] rounded-xl p-3.5 text-xs tabular-nums">
        <div>
          <div className="flex justify-between items-center mb-1">
            <span className="font-bold text-red-800 inline-flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 fill-red-600 text-red-700" />
              Vita attuale
            </span>
            <strong className="text-[#2b1c12]">{player.hp} / {player.maxHp}</strong>
          </div>
          <div className="h-2.5 rounded-full bg-[#e6d8c0] overflow-hidden border border-red-300">
            <div className="h-full bg-gradient-to-r from-red-600 to-rose-500 transition-[width] duration-300" style={{ width: `${hpPct}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <span className="font-bold text-sky-800 inline-flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 fill-sky-500 text-sky-700" />
              Chakra attuale
            </span>
            <strong className="text-[#2b1c12]">{player.chakra} / {player.maxChakra}</strong>
          </div>
          <div className="h-2.5 rounded-full bg-[#e6d8c0] overflow-hidden border border-sky-300">
            <div className="h-full bg-gradient-to-r from-sky-600 to-cyan-500 transition-[width] duration-300" style={{ width: `${chPct}%` }} />
          </div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'all', label: 'Tutto il Menu' },
          { id: 'vita', label: 'Recupero Vita' },
          { id: 'chakra', label: 'Recupero Chakra' },
          { id: 'combo', label: 'Vita e Chakra' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id as 'all' | 'vita' | 'chakra' | 'combo')}
            className={`whitespace-nowrap px-3.5 py-1.5 rounded-md text-xs font-bold border transition ${
              filter === t.id
                ? 'bg-[#8c2d19] border-[#5f1a0c] text-[#fff6e5]'
                : 'bg-[#f3e5c7] border-[#c4a578] text-[#3a2819] hover:bg-[#e8d5ae]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Dish cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {dishes.map((dish) => {
          const canAfford = player.ryo >= dish.cost;
          const useless =
            isFull ||
            (!dish.fullRestore &&
              dish.hpRestore > 0 &&
              dish.chakraRestore === 0 &&
              player.hp >= player.maxHp) ||
            (!dish.fullRestore &&
              dish.chakraRestore > 0 &&
              dish.hpRestore === 0 &&
              player.chakra >= player.maxChakra);

          return (
            <div
              key={dish.id}
              className="bg-[#fffdf8] border border-[#c9ab80] rounded-xl p-4 flex flex-col justify-between gap-3 shadow-sm"
            >
              <div>
                <h3 className="text-base font-bold text-[#2b1c12]">{dish.name}</h3>
                <p className="text-xs text-[#5d432c] mt-1 leading-relaxed">{dish.desc}</p>
                <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs font-bold tabular-nums">
                  {dish.fullRestore ? (
                    <span className="inline-flex items-center gap-1 text-emerald-800">
                      <Sparkles className="w-3.5 h-3.5" />
                      100% Vita e Chakra
                    </span>
                  ) : (
                    <>
                      {dish.hpRestore > 0 && (
                        <span className="inline-flex items-center gap-1 text-red-700">
                          <Heart className="w-3.5 h-3.5 fill-red-500 text-red-700" />
                          +{dish.hpRestore} Vita
                        </span>
                      )}
                      {dish.chakraRestore > 0 && (
                        <span className="inline-flex items-center gap-1 text-sky-700">
                          <Droplets className="w-3.5 h-3.5 fill-sky-500 text-sky-700" />
                          +{dish.chakraRestore} Chakra
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-[#e8d8bc]">
                <button
                  type="button"
                  disabled={!canAfford || useless}
                  onClick={() => onBuyFood(dish)}
                  className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#b45309] hover:bg-[#92400e] disabled:opacity-45 text-white text-xs font-bold tabular-nums"
                >
                  {useless ? 'Già al massimo' : 'Ordina e mangia'}
                  {!useless && (
                    <>
                      <span aria-hidden="true">·</span>
                      <RyoIcon size={14} />
                      <span>{dish.cost}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Free Hospital Rest for broke shinobi */}
      <div className="rounded-xl bg-[#eef6fb] border border-[#7faec9] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Hospital className="w-5 h-5 text-sky-800 shrink-0" />
          <div>
            <strong className="text-sm text-[#17394f] block">Infermeria del Villaggio</strong>
            <span className="text-xs text-[#2b5570]">
              Riposo gratuito fino al 50% di Vita e Chakra quando sei a corto di Ryo.
            </span>
          </div>
        </div>
        <button
          type="button"
          disabled={player.hp >= Math.ceil(player.maxHp * 0.5) && player.chakra >= Math.ceil(player.maxChakra * 0.5)}
          onClick={onFreeRest}
          className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-md bg-[#0369a1] hover:bg-[#075985] text-white text-xs font-bold"
        >
          Riposa gratis (50%)
        </button>
      </div>
    </section>
  );
}
