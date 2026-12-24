import { BookOpen, Home, ShieldAlert, Swords, UtensilsCrossed } from 'lucide-react';
import { getVillageMapSrc } from '../game/assets';
import type { Player, VillageTab } from '../game/types';
import { IconBadge } from './IconBadge';

interface VillageMapProps {
  player: Player;
  onSelectBuilding: (tab: VillageTab) => void;
}

export function VillageMap({ player, onSelectBuilding }: VillageMapProps) {
  const mapSrc = getVillageMapSrc(player.village);

  return (
    <section className="flex flex-col gap-4">
      <div className="panel-parchment rounded-xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#c9ab80]">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconBadge raw={player.village} size={26} />
            <h1 className="font-display text-xl lg:text-2xl font-bold text-[#2b1c12] truncate">
              {player.village}
            </h1>
          </div>
          <span className="text-xs text-[#694d34] hidden sm:inline">
            Seleziona un edificio sulla mappa
          </span>
        </div>

        <div className="relative w-full aspect-[16/9] bg-[#e2d0ad] overflow-hidden">
          <img
            src={mapSrc}
            alt={`Mappa di ${player.village}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10 pointer-events-none" />

          {/* Interactive building pins positioned over the village courtyard */}
          <button
            type="button"
            onClick={() => onSelectBuilding('academy')}
            className="whitespace-nowrap shrink-0 absolute left-[12%] top-[44%] -translate-y-1/2 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#fffaf0]/95 hover:bg-[#8c2d19] text-[#2b1c12] hover:text-[#fff6e5] border border-[#8c6d43] text-xs sm:text-sm font-bold shadow-lg transition"
          >
            <BookOpen className="w-4 h-4 text-[#8c2d19]" />
            Accademia
          </button>

          <button
            type="button"
            onClick={() => onSelectBuilding('missions')}
            className="whitespace-nowrap shrink-0 absolute right-[13%] top-[34%] -translate-y-1/2 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#fffaf0]/95 hover:bg-[#8c2d19] text-[#2b1c12] hover:text-[#fff6e5] border border-[#8c6d43] text-xs sm:text-sm font-bold shadow-lg transition"
          >
            <ShieldAlert className="w-4 h-4 text-[#8c2d19]" />
            Cancelli / Missioni
          </button>

          <button
            type="button"
            onClick={() => onSelectBuilding('food')}
            className="whitespace-nowrap shrink-0 absolute left-[34%] bottom-[16%] inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#fffaf0]/95 hover:bg-[#b45309] text-[#2b1c12] hover:text-white border border-[#8c6d43] text-xs sm:text-sm font-bold shadow-lg transition"
          >
            <UtensilsCrossed className="w-4 h-4 text-[#b45309]" />
            Negozio Cibo / Ramen
          </button>

          <button
            type="button"
            onClick={() => onSelectBuilding('armory')}
            className="whitespace-nowrap shrink-0 absolute left-[62%] bottom-[16%] -translate-x-1/2 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#fffaf0]/95 hover:bg-[#8c2d19] text-[#2b1c12] hover:text-[#fff6e5] border border-[#8c6d43] text-xs sm:text-sm font-bold shadow-lg transition"
          >
            <Swords className="w-4 h-4 text-[#8c2d19]" />
            Armeria
          </button>

          <button
            type="button"
            onClick={() => onSelectBuilding('inventory')}
            className="whitespace-nowrap shrink-0 absolute right-[6%] bottom-[22%] inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#fffaf0]/95 hover:bg-[#8c2d19] text-[#2b1c12] hover:text-[#fff6e5] border border-[#8c6d43] text-xs sm:text-sm font-bold shadow-lg transition"
          >
            <Home className="w-4 h-4 text-[#8c2d19]" />
            Casa / Deposito
          </button>
        </div>
      </div>

      {/* Direct action bar below map for fast access */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          {
            tab: 'academy' as VillageTab,
            title: 'Accademia',
            sub: player.academyProgress < 3 ? `Lezioni ${player.academyProgress}/3` : 'Tecniche e Alberi',
          },
          { tab: 'missions' as VillageTab, title: 'Missioni', sub: 'Arena 20×14 e Esami' },
          { tab: 'food' as VillageTab, title: 'Cucina e Ramen', sub: 'Recupera Vita o Chakra' },
          { tab: 'armory' as VillageTab, title: 'Armeria', sub: 'Armi e Armature' },
          { tab: 'inventory' as VillageTab, title: 'Casa / Deposito', sub: 'Zaino e Bottini' },
        ].map((card, i) => (
          <button
            key={card.tab}
            type="button"
            onClick={() => onSelectBuilding(card.tab)}
            className={`panel-parchment hover:border-[#8c2d19] rounded-xl px-3.5 py-3 text-left transition ${
              i === 4 ? 'col-span-2 sm:col-span-1' : ''
            }`}
          >
            <span className="text-sm font-bold text-[#7c2d12] block">{card.title}</span>
            <span className="text-[11px] text-[#5d432c]">{card.sub}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
