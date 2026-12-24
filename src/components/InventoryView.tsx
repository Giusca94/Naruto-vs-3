import { ArrowLeft } from 'lucide-react';
import { CONSUMABLE_CATALOG, formatStatBonuses, getCatalogBase } from '../game/items';
import { computeCurrentWeight, getDerivedStats, getMaxCarryWeight } from '../game/rules';
import type { ArmorDef, Player, WeaponDef } from '../game/types';

interface InventoryViewProps {
  player: Player;
  onBack: () => void;
  onEquipGear: (uid: string) => void;
  onUnequipWeapon: (idx: number) => void;
  onMoveGearToStorage: (uid: string) => void;
  onMoveGearToBag: (uid: string) => void;
  onMoveConsToStorage: (id: string) => void;
  onMoveConsToBag: (id: string) => void;
}

export function InventoryView({
  player,
  onBack,
  onEquipGear,
  onUnequipWeapon,
  onMoveGearToStorage,
  onMoveGearToBag,
  onMoveConsToStorage,
  onMoveConsToBag,
}: InventoryViewProps) {
  const der = getDerivedStats(player);
  const curW = computeCurrentWeight(player);
  const maxW = getMaxCarryWeight(player);
  const usedHands = der.eqWeapons.reduce((s, w) => s + w.hands, 0);

  const consBagKeys = Object.keys(player.backpack).filter((k) => player.backpack[k] > 0);
  const consStorageKeys = Object.keys(player.storage).filter((k) => player.storage[k] > 0);

  return (
    <section className="panel-parchment rounded-xl p-5 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#bfa47a] pb-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#2b1c12]">Casa, Zaino e Deposito</h2>
          <p className="text-xs text-[#694d34] tabular">
            Carico: <strong>{curW} / {maxW} kg</strong> · Mani occupate: <strong>{usedHands} / 2</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#3f3124] hover:bg-[#52402f] text-amber-100 text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Torna alla Mappa
        </button>
      </div>

      {/* Equipped */}
      <div className="bg-[#231c15] text-[#f3efe6] rounded-lg p-4 flex flex-col gap-2.5 text-sm">
        <div>
          <span className="text-xs text-stone-400 block">Armatura indossata</span>
          <strong className="text-amber-200">{der.armorBase.name}</strong>{' '}
          <span className="text-xs text-stone-300 tabular">({der.armorBase.weight} kg · {der.armorBase.effect})</span>
          {der.armorInst.dropped && (
            <span className="text-xs text-emerald-300 font-bold ml-2">
              Bottino: {formatStatBonuses(der.armorInst.statBonuses)}
            </span>
          )}
        </div>

        <div className="border-t border-stone-700/70 pt-2">
          <span className="text-xs text-stone-400 block mb-1.5">Armi equipaggiate ({usedHands}/2 mani)</span>
          {der.eqWeapons.length === 0 ? (
            <p className="text-xs text-stone-400">Nessuna arma equipaggiata (Mani Nude).</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {der.eqWeapons.map((w, idx) => (
                <div key={w.uid} className="flex flex-wrap items-center justify-between gap-2 bg-black/30 rounded-md px-3 py-2">
                  <div className="text-xs">
                    <strong className="text-stone-100 text-sm">{w.name}</strong>{' '}
                    <span className="text-stone-400 tabular">
                      · {w.hands} {w.hands === 1 ? 'Mano' : 'Mani'} · Danno +{w.dmg} · {w.weight} kg
                    </span>
                    {w.dropped && (
                      <span className="text-emerald-300 font-bold ml-2">
                        Bottino: {formatStatBonuses(w.statBonuses)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onUnequipWeapon(idx)}
                    className="whitespace-nowrap shrink-0 px-2.5 py-1 rounded bg-stone-700 hover:bg-stone-600 text-stone-100 text-xs font-semibold cursor-pointer"
                  >
                    Metti nello Zaino
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bag */}
      <div>
        <h3 className="font-display text-lg font-bold text-[#2f1e12] mb-2">Zaino</h3>
        {player.gearBag.length === 0 && consBagKeys.length === 0 ? (
          <p className="text-xs text-[#6d5339]">Lo zaino è vuoto.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {player.gearBag.map((g) => {
              const base = getCatalogBase(g.catId) as ArmorDef | WeaponDef | null;
              if (!base) return null;
              return (
                <div
                  key={g.uid}
                  className="flex flex-wrap items-center justify-between gap-2 bg-[#fbf4e4] border border-[#bfa47a] rounded-lg px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <strong className="text-sm text-[#2a1d13]">{base.name}</strong>{' '}
                    <span className="text-xs text-[#6d5339] tabular">({base.weight} kg)</span>
                    {g.dropped && (
                      <span className="text-xs font-bold text-amber-700 ml-2">
                        Bottino: {formatStatBonuses(g.statBonuses)}
                      </span>
                    )}
                    <p className="text-xs text-[#59402a]">{base.effect}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEquipGear(g.uid)}
                      className="whitespace-nowrap px-2.5 py-1.5 rounded bg-[#8c2d19] hover:bg-[#a6361f] text-[#fff6e5] text-xs font-bold cursor-pointer"
                    >
                      Equipaggia
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveGearToStorage(g.uid)}
                      className="whitespace-nowrap px-2.5 py-1.5 rounded bg-[#3f3124] hover:bg-[#52402f] text-amber-100 text-xs font-semibold cursor-pointer"
                    >
                      Deposito
                    </button>
                  </div>
                </div>
              );
            })}
            {consBagKeys.map((k) => {
              const c = CONSUMABLE_CATALOG.find((x) => x.id === k);
              if (!c) return null;
              const qty = player.backpack[k];
              return (
                <div
                  key={k}
                  className="flex flex-wrap items-center justify-between gap-2 bg-[#fbf4e4] border border-[#bfa47a] rounded-lg px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <strong className="text-sm text-[#2a1d13]">{c.name} ×{qty}</strong>{' '}
                    <span className="text-xs text-[#6d5339] tabular">({(c.weight * qty).toFixed(1)} kg totali)</span>
                    <p className="text-xs text-[#59402a]">{c.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onMoveConsToStorage(k)}
                    className="whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded bg-[#3f3124] hover:bg-[#52402f] text-amber-100 text-xs font-semibold cursor-pointer"
                  >
                    Deposito
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Storage */}
      <div>
        <h3 className="font-display text-lg font-bold text-[#2f1e12] mb-2">Deposito del Villaggio</h3>
        {player.gearStorage.length === 0 && consStorageKeys.length === 0 ? (
          <p className="text-xs text-[#6d5339]">Il deposito è vuoto.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {player.gearStorage.map((g) => {
              const base = getCatalogBase(g.catId) as ArmorDef | WeaponDef | null;
              if (!base) return null;
              return (
                <div
                  key={g.uid}
                  className="flex flex-wrap items-center justify-between gap-2 bg-[#efe3c8] border border-[#bfa47a] rounded-lg px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <strong className="text-sm text-[#2a1d13]">{base.name}</strong>{' '}
                    <span className="text-xs text-[#6d5339] tabular">({base.weight} kg)</span>
                    {g.dropped && (
                      <span className="text-xs font-bold text-amber-800 ml-2">
                        Bottino: {formatStatBonuses(g.statBonuses)}
                      </span>
                    )}
                    <p className="text-xs text-[#59402a]">{base.effect}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onMoveGearToBag(g.uid)}
                    className="whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded bg-[#8c2d19] hover:bg-[#a6361f] text-[#fff6e5] text-xs font-bold cursor-pointer"
                  >
                    Prendi nello Zaino
                  </button>
                </div>
              );
            })}
            {consStorageKeys.map((k) => {
              const c = CONSUMABLE_CATALOG.find((x) => x.id === k);
              if (!c) return null;
              const qty = player.storage[k];
              return (
                <div
                  key={k}
                  className="flex flex-wrap items-center justify-between gap-2 bg-[#efe3c8] border border-[#bfa47a] rounded-lg px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <strong className="text-sm text-[#2a1d13]">{c.name} ×{qty}</strong>{' '}
                    <span className="text-xs text-[#6d5339] tabular">({c.weight} kg ciascuno)</span>
                    <p className="text-xs text-[#59402a]">{c.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onMoveConsToBag(k)}
                    className="whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded bg-[#8c2d19] hover:bg-[#a6361f] text-[#fff6e5] text-xs font-bold cursor-pointer"
                  >
                    Prendi nello Zaino
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
