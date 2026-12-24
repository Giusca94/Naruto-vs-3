import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Crosshair,
  Footprints,
  Hand,
  Lock,
  Shield,
  Swords,
  Undo2,
  Weight,
} from 'lucide-react';
import { ARMOR_CATALOG, CONSUMABLE_CATALOG, WEAPON_CATALOG } from '../game/items';
import { canUnlockGear, isProficientWithWeapon } from '../game/rules';
import type { Player, PurchaseHistoryEntry } from '../game/types';
import { RyoIcon } from './RyoIcon';

interface ArmoryViewProps {
  player: Player;
  lastUndo: PurchaseHistoryEntry | null;
  onBack: () => void;
  onBuyGear: (id: string) => void;
  onUndoLastPurchase: () => void;
}

const RARITY_COLOR: Record<string, string> = {
  Comune: '#6b5333',
  Rara: '#0369a1',
  Leggendaria: '#b45309',
};

export function ArmoryView({
  player,
  lastUndo,
  onBack,
  onBuyGear,
  onUndoLastPurchase,
}: ArmoryViewProps) {
  const [cat, setCat] = useState<'weapon' | 'armor' | 'consumable'>('weapon');

  return (
    <section className="panel-parchment rounded-xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c9ab80] pb-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#2b1c12]">Armeria del Villaggio</h2>
          <p className="text-xs text-[#694d34] flex items-center gap-1.5 mt-0.5 tabular-nums">
            <RyoIcon size={15} />
            <span>
              Ryo disponibili: <strong className="text-[#7c2d12]">{player.ryo}</strong>
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {lastUndo && lastUndo.shop === 'armory' && (
            <button
              type="button"
              onClick={onUndoLastPurchase}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-100 hover:bg-amber-200 border border-amber-500 text-amber-950 text-xs font-bold transition tabular-nums"
              title={`Annulla ${lastUndo.label}`}
            >
              <Undo2 className="w-3.5 h-3.5" />
              Annulla: {lastUndo.label} (+{lastUndo.costRyo})
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#4a3624] hover:bg-[#5e452e] text-[#fff6e5] text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Torna alla Mappa
          </button>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'weapon', label: 'Armi' },
          { id: 'armor', label: 'Armature e Vesti' },
          { id: 'consumable', label: 'Consumabili Tattici' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setCat(t.id as 'armor' | 'weapon' | 'consumable')}
            className={`whitespace-nowrap shrink-0 px-4 py-1.5 rounded-md text-xs font-bold border transition ${
              cat === t.id
                ? 'bg-[#8c2d19] border-[#5f1a0c] text-[#fff6e5]'
                : 'bg-[#f3e5c7] border-[#c4a578] text-[#3a2819] hover:bg-[#e8d5ae]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Weapons Grid — crisp scannable stat highlights */}
      {cat === 'weapon' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {WEAPON_CATALOG.map((w) => {
            const unlocked = canUnlockGear(player, w);
            const proficient = isProficientWithWeapon(player, w);
            return (
              <div
                key={w.id}
                className="bg-[#fffdf8] border border-[#c9ab80] rounded-xl p-4 flex flex-col justify-between gap-3 shadow-sm"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#2b1c12] leading-tight">{w.name}</h3>
                      <span
                        className="text-[11px] font-semibold"
                        style={{ color: RARITY_COLOR[w.rarity] || '#6b5333' }}
                      >
                        {w.rarity} · {w.useType}
                      </span>
                    </div>
                    {proficient && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Competente
                      </span>
                    )}
                  </div>

                  {/* Highlighted Weapon Stats */}
                  <div className="grid grid-cols-2 gap-1.5 text-xs tabular-nums">
                    <div className="bg-[#f7eedc] border border-[#e0cfa9] rounded-md px-2.5 py-1.5 flex items-center gap-1.5">
                      <Swords className="w-3.5 h-3.5 text-[#8c2d19] shrink-0" />
                      <span>
                        Danno: <strong className="text-[#7c2d12]">+{w.dmg}</strong>
                      </span>
                    </div>
                    <div className="bg-[#f7eedc] border border-[#e0cfa9] rounded-md px-2.5 py-1.5 flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                      <span className="truncate" title={w.rangeText}>
                        <strong>{w.maxRange}m</strong> max
                      </span>
                    </div>
                    <div className="bg-[#f7eedc] border border-[#e0cfa9] rounded-md px-2.5 py-1.5 flex items-center gap-1.5">
                      <Hand className="w-3.5 h-3.5 text-[#6d5339] shrink-0" />
                      <span>
                        <strong>{w.hands}</strong> {w.hands === 1 ? 'mano' : 'mani'}
                      </span>
                    </div>
                    <div className="bg-[#f7eedc] border border-[#e0cfa9] rounded-md px-2.5 py-1.5 flex items-center gap-1.5">
                      <Weight className="w-3.5 h-3.5 text-[#6d5339] shrink-0" />
                      <span>
                        <strong>{w.weight}</strong> kg
                      </span>
                    </div>
                  </div>

                  <p className="text-xs font-semibold text-[#5a3216] bg-[#f4e8d1] border border-[#d7c099] rounded-md px-2.5 py-1.5">
                    {w.effect}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e8d8bc]">
                  <span className="text-[11px] text-[#6d5339] tabular-nums">
                    Grado {w.reqRank} · Liv. {w.minLvl}
                  </span>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onBuyGear(w.id)}
                      className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#8c2d19] hover:bg-[#a6361f] text-[#fff6e5] text-xs font-bold tabular-nums"
                    >
                      Acquista · <RyoIcon size={14} /> {w.cost}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8c2d19] whitespace-nowrap">
                      <Lock className="w-3.5 h-3.5" />
                      Bloccata
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Armors Grid */}
      {cat === 'armor' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ARMOR_CATALOG.filter((a) => a.cost > 0).map((item) => {
            const unlocked = canUnlockGear(player, item);
            return (
              <div
                key={item.id}
                className="bg-[#fffdf8] border border-[#c9ab80] rounded-xl p-4 flex flex-col justify-between gap-3 shadow-sm"
              >
                <div className="flex flex-col gap-2.5">
                  <div>
                    <h3 className="text-base font-bold text-[#2b1c12] leading-tight">{item.name}</h3>
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: RARITY_COLOR[item.rarity] || '#6b5333' }}
                    >
                      {item.rarity}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-xs tabular-nums">
                    <div className="bg-[#f7eedc] border border-[#e0cfa9] rounded-md px-2 py-1.5 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                      <strong>+{Math.min(50, item.defBonus * 3)}% Res. Fis.</strong>
                    </div>
                    <div className="bg-[#f7eedc] border border-[#e0cfa9] rounded-md px-2 py-1.5 flex items-center gap-1.5">
                      <Footprints className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <strong>+{item.speedBonus}m</strong>
                    </div>
                    <div className="bg-[#f7eedc] border border-[#e0cfa9] rounded-md px-2 py-1.5 flex items-center gap-1.5">
                      <Weight className="w-3.5 h-3.5 text-[#6d5339] shrink-0" />
                      <strong>{item.weight} kg</strong>
                    </div>
                  </div>

                  <p className="text-xs font-semibold text-[#5a3216] bg-[#f4e8d1] border border-[#d7c099] rounded-md px-2.5 py-1.5">
                    {item.effect}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e8d8bc]">
                  <span className="text-[11px] text-[#6d5339] tabular-nums">
                    Grado {item.reqRank} · Liv. {item.minLvl}
                  </span>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onBuyGear(item.id)}
                      className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#8c2d19] hover:bg-[#a6361f] text-[#fff6e5] text-xs font-bold tabular-nums"
                    >
                      Acquista · <RyoIcon size={14} /> {item.cost}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8c2d19] whitespace-nowrap">
                      <Lock className="w-3.5 h-3.5" />
                      Bloccata
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Consumables Grid */}
      {cat === 'consumable' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CONSUMABLE_CATALOG.map((c) => {
            const ownedQty = (player.backpack[c.id] || 0) + (player.storage[c.id] || 0);
            return (
              <div
                key={c.id}
                className="bg-[#fffdf8] border border-[#c9ab80] rounded-xl p-4 flex flex-col justify-between gap-3 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-[#2b1c12]">{c.name}</h3>
                    <span className="text-[11px] font-semibold text-[#6d5339] tabular-nums whitespace-nowrap">
                      {c.weight} kg · Posseduti: {ownedQty}
                    </span>
                  </div>
                  <p className="text-xs text-[#59402a] mt-1.5 leading-relaxed">{c.desc}</p>
                </div>
                <div className="flex items-center justify-end pt-2 border-t border-[#e8d8bc]">
                  <button
                    type="button"
                    onClick={() => onBuyGear(c.id)}
                    className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#8c2d19] hover:bg-[#a6361f] text-[#fff6e5] text-xs font-bold tabular-nums"
                  >
                    Acquista · <RyoIcon size={14} /> {c.cost}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
