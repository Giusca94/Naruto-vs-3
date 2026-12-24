import { Fragment, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Droplets,
  GraduationCap,
  Heart,
  Info,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Undo2,
  Zap,
} from 'lucide-react';
import { COMPETENCE_CATALOG, EFFECT_GLOSSARY, STATUS_CATALOG } from '../game/items';
import {
  JUTSU_ROLE_LABELS,
  getAvailableJutsusForPlayer,
  getJutsuActionType,
  getJutsuRoles,
  getJutsuStatReq,
  getJutsuStats,
} from '../game/jutsus';
import { STAT_LABELS, getEffectiveStats } from '../game/rules';
import type {
  ActionType,
  ComputedJutsuStats,
  JutsuDef,
  JutsuRoleTag,
  Player,
  PurchaseHistoryEntry,
  StatusId,
} from '../game/types';
import { IconBadge } from './IconBadge';
import { JutsuAnimPreview } from './JutsuAnimPreview';
import { JutsuDetailCard } from './JutsuDetailCard';
import { RyoIcon } from './RyoIcon';

interface AcademyViewProps {
  player: Player;
  lastUndo: PurchaseHistoryEntry | null;
  onBack: () => void;
  onStartLesson: (lessonKey: string) => void;
  onBuyJutsu: (id: string) => void;
  onUpgradeJutsu: (id: string, cost: number) => void;
  onBuyCompetence: (id: string) => void;
  onUndoLastPurchase: () => void;
}

const EL_LABELS: Record<string, string> = {
  Fuoco: 'Katon (Fuoco)',
  Acqua: 'Suiton (Acqua)',
  Vento: 'Futon (Vento)',
  Terra: 'Doton (Terra)',
  Fulmine: 'Raiton (Fulmine)',
};

const ROLE_META: Record<
  JutsuRoleTag,
  { label: string; bg: string; text: string }
> = {
  offensiva: { label: 'Offensiva', bg: '#991b1b', text: '#fef2f2' },
  difensiva: { label: 'Difensiva', bg: '#0f766e', text: '#f0fdfa' },
  controllo: { label: 'Controllo', bg: '#5b21b6', text: '#f5f3ff' },
  supporto: { label: 'Supporto', bg: '#b45309', text: '#fffbeb' },
  esplorazione: { label: 'Esplorazione', bg: '#0369a1', text: '#f0f9ff' },
};

const ACTION_META: Record<
  ActionType,
  { label: string; glossaryKey: string | null; bg: string; text: string; border: string }
> = {
  normal: {
    label: 'Azione (PA)',
    glossaryKey: 'pa',
    bg: '#fef2f2',
    text: '#7f1d1d',
    border: '#fca5a5',
  },
  movement: {
    label: 'Movimento (PM)',
    glossaryKey: 'movimento',
    bg: '#ecfdf5',
    text: '#065f46',
    border: '#6ee7b7',
  },
  reaction: {
    label: 'Reazione (2 PA)',
    glossaryKey: 'reazione',
    bg: '#f0fdfa',
    text: '#115e59',
    border: '#5eead4',
  },
  utility: {
    label: 'Fuori combattimento',
    glossaryKey: null,
    bg: '#f0f9ff',
    text: '#0c4a6e',
    border: '#7dd3fc',
  },
};

function RoleIcon({ role, className = 'w-3 h-3' }: { role: JutsuRoleTag; className?: string }) {
  if (role === 'difensiva') return <Shield className={className} />;
  if (role === 'controllo') return <Zap className={className} />;
  if (role === 'supporto') return <Heart className={className} />;
  if (role === 'esplorazione') return <Compass className={className} />;
  return <Swords className={className} />;
}

const LESSONS_INFO = [
  { step: 1, key: 'ACADEMY_1', title: 'Lezione 1: Sostituzione e Trasformazione', reward: 'Kawarimi + Henge' },
  { step: 2, key: 'ACADEMY_2', title: 'Lezione 2: Controllo Chakra e Lancio', reward: "Camminata sull'Acqua + Comp. Armi da Lancio" },
  { step: 3, key: 'ACADEMY_3', title: 'Lezione 3: Esame Finale e Liberazione', reward: 'Kai + 1 Punto Caratteristica' },
];

type ActiveEffectKey = { kind: 'status'; id: StatusId } | { kind: 'glossary'; id: string };

function getStatusTailoredDetail(
  statusId: StatusId,
  potency: number,
  dotDmg: number
): { title: string; color: string; summary: string } {
  const base = STATUS_CATALOG[statusId];
  switch (statusId) {
    case 'burned':
      return {
        title: base.name,
        color: base.color,
        summary: `Infligge ${dotDmg} danni da Fuoco per turno e riduce le difese. Potenziato sui Colpi Critici (+25% danni).`,
      };
    case 'slowed':
      return {
        title: base.name,
        color: base.color,
        summary: `Riduce i Punti Movimento (PM) e abbassa la Res. Fisica del bersaglio.`,
      };
    case 'paralyzed':
      return {
        title: base.name,
        color: base.color,
        summary: `Riduce i PM, impedisce di usare Reazioni e penalizza la Probabilità Critico di −${potency * 3}%.`,
      };
    case 'blinded':
      return {
        title: base.name,
        color: base.color,
        summary: `Limita la portata massima di attacchi e tecniche a 2 caselle e riduce la Probabilità Critico di −${potency * 3}%.`,
      };
    case 'immobilized':
      return {
        title: base.name,
        color: base.color,
        summary: base.desc,
      };
    case 'exposed':
      return {
        title: base.name,
        color: base.color,
        summary: `Apre la guardia del bersaglio riducendo Res. Fisica e Resistenze Elementali di −${potency * 4}%.`,
      };
    default:
      return {
        title: base.name,
        color: base.color,
        summary: base.desc,
      };
  }
}

function buildMasterySteps(
  j: JutsuDef,
  info: ComputedJutsuStats,
  effNin: number
): Array<{ lv: number; text: string }> {
  const isGenjutsu = j.type === 'gen';
  const isDamage = j.category === 'damage' && !isGenjutsu;
  const isHeal = j.category === 'heal';
  const baseDur = j.category === 'reaction' ? j.duration || 1 : j.duration || 2;
  const basePotency = info.isInnate ? 3 : 2;
  const baseBonus = j.bonusVal ?? basePotency;
  const maxBonus = baseBonus + 1;
  const maxPotency = basePotency + 1;
  const hasDot = Boolean(j.dotDmg && j.dotDmg > 0);
  const maxDot = hasDot ? Math.round((j.dotDmg || 0) * 1.4) : 0;

  const bonusLabel =
    j.bonusStat === 'defAll'
      ? 'Res. Fisica e Elementali'
      : j.bonusStat === 'defTai'
      ? 'Res. Fisica %'
      : j.bonusStat === 'speedAndHit'
      ? 'PM e Critico %'
      : j.bonusStat === 'hit'
      ? 'Critico %'
      : j.bonusStat === 'byakugo'
      ? 'Resistenze e Critico %'
      : 'Bonus';

  const penaltyStatusId = j.statusId === 'immobilized' ? j.extraStatusId : j.statusId || j.extraStatusId;
  const penaltyLabel =
    penaltyStatusId === 'blinded' || penaltyStatusId === 'paralyzed'
      ? 'Critico %'
      : penaltyStatusId === 'slowed'
      ? 'Res. Fisica %'
      : penaltyStatusId === 'burned'
      ? 'Danno DoT'
      : 'Resistenze %';

  let step1 = '';
  if (isDamage) {
    const baseMult =
      info.mastery >= 5 ? (info.baseCd === 0 ? 1.5 : 1.4) : info.mastery >= 3 ? 1.2 : 1;
    const rawAvg = Math.round(info.finalDmg / baseMult);
    const bMin = Math.max(1, Math.round(rawAvg * 0.9));
    const bMax = Math.max(bMin, Math.round(rawAvg * 1.1));
    step1 = `Danno base: **${bMin}–${bMax}** (prima di statistiche/affinità)`;
  } else if (isHeal) {
    const bHeal = Math.max(4, Math.round((j.baseHeal ?? info.finalPa * 2) + effNin * (j.healMult ?? 0.35)));
    step1 = `Cura base: **+${bHeal} PV**${j.cleanse ? ' · **Purifica**' : ''}`;
  } else if (j.category === 'debuff' || isGenjutsu) {
    const onlyImmobile = j.statusId === 'immobilized' && !j.extraStatusId;
    if (onlyImmobile) {
      step1 = `0 danni diretti · Durata: **${baseDur} ${baseDur === 1 ? 'turno' : 'turni'}**${hasDot ? ` · DoT: **${j.dotDmg} PV/t**` : ''}`;
    } else {
      step1 = `${isGenjutsu ? '0 danni diretti · ' : ''}${penaltyLabel}: **−${basePotency}** · Durata: **${baseDur} ${baseDur === 1 ? 'turno' : 'turni'}**${hasDot ? ` · DoT: **${j.dotDmg} PV/t**` : ''}`;
    }
  } else {
    step1 = `${bonusLabel}: **+${baseBonus}** · Durata: **${baseDur} ${baseDur === 1 ? 'turno' : 'turni'}**`;
  }

  const step2 = 'Costo PC: **−2**';

  const step3 = isDamage
    ? 'Danno: **+20%**'
    : isHeal
    ? 'Cura: **+20%**'
    : `Durata: da **${baseDur}** a **${baseDur + 1} turni**`;

  const step4 = info.isSelfOrMelee
    ? 'Costo PC: **−6** (totale)'
    : 'Portata: **+4m** · Costo PC: **−4** (totale)';

  let step5 = '';
  if (isDamage) {
    step5 =
      info.baseCd === 0
        ? 'Danno: **+50%**'
        : `Danno: **+40%** · Ricarica: **−1** (da **${info.baseCd}** a **${Math.max(0, info.baseCd - 1)}**)`;
  } else if (isHeal) {
    step5 =
      info.baseCd > 0
        ? `Cura: **+40%** · Ricarica: **−1** (da **${info.baseCd}** a **${Math.max(0, info.baseCd - 1)}**)`
        : 'Cura: **+40%**';
  } else if (j.category === 'debuff') {
    const onlyImmobile = j.statusId === 'immobilized' && !j.extraStatusId;
    if (onlyImmobile) {
      step5 = hasDot
        ? `Danno: da **${j.dotDmg}** a **${maxDot} per turno**`
        : 'Controllo più solido e resistente';
    } else {
      step5 = `${penaltyLabel}: da **−${basePotency}** a **−${maxPotency}**${hasDot ? ` · Danno: **${maxDot} per turno**` : ''}`;
    }
  } else {
    step5 = `${bonusLabel}: da **+${baseBonus}** a **+${maxBonus}**`;
  }

  return [
    { lv: 1, text: step1 },
    { lv: 2, text: step2 },
    { lv: 3, text: step3 },
    { lv: 4, text: step4 },
    { lv: 5, text: step5 },
  ];
}

function BoldMarkdown({ text }: { text: string }) {
  const tokens = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {tokens.map((tok, i) =>
        tok.startsWith('**') && tok.endsWith('**') ? (
          <strong key={i} className="font-bold text-slate-50">
            {tok.slice(2, -2)}
          </strong>
        ) : (
          <Fragment key={i}>{tok}</Fragment>
        )
      )}
    </>
  );
}

export function AcademyView({
  player,
  lastUndo,
  onBack,
  onStartLesson,
  onBuyJutsu,
  onUpgradeJutsu,
  onBuyCompetence,
  onUndoLastPurchase,
}: AcademyViewProps) {
  const categories = useMemo(() => {
    const list: Array<{ id: string; label: string; iconKey?: string }> = [];
    if (player.clanId && player.clanId !== 'none') {
      list.push({ id: 'clan', label: player.clanName, iconKey: player.clanId });
    }
    ['Fuoco', 'Acqua', 'Vento', 'Terra', 'Fulmine']
      .filter((el) => player.element.includes(el))
      .forEach((el) => list.push({ id: `el_${el}`, label: EL_LABELS[el], iconKey: el }));
    list.push({ id: 'nin_pure', label: 'Ninjutsu e Evocazioni' });
    list.push({ id: 'tai', label: 'Taijutsu' });
    list.push({ id: 'gen', label: 'Genjutsu' });
    list.push({ id: 'iryo', label: 'Arti Mediche' });
    list.push({ id: 'comp', label: 'Competenze' });
    return list;
  }, [player.clanId, player.clanName, player.element]);

  const [activeCat, setActiveCat] = useState(categories[0]?.id || 'nin_pure');
  const [roleFilter, setRoleFilter] = useState<'all' | JutsuRoleTag>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredEffect, setHoveredEffect] = useState<ActiveEffectKey | null>(null);
  const [hoveredPreview, setHoveredPreview] = useState<{ jutsu: JutsuDef; rect: DOMRect } | null>(null);

  const safeCat = categories.some((c) => c.id === activeCat) ? activeCat : categories[0].id;
  const available = useMemo(() => getAvailableJutsusForPlayer(player), [player]);
  const effStats = useMemo(() => getEffectiveStats(player), [player]);
  const nextLesson = LESSONS_INFO.find((l) => l.step === (player.academyProgress || 0) + 1);

  const catItems = useMemo(() => {
    if (safeCat === 'comp') return [];
    return available.filter((j) => {
      if (safeCat === 'clan') return Boolean(j.reqClan);
      if (safeCat.startsWith('el_')) return j.reqElement === safeCat.replace('el_', '');
      if (safeCat === 'iryo') return j.id.startsWith('iryo_');
      if (safeCat === 'nin_pure')
        return !j.reqClan && !j.reqElement && j.type === 'nin' && !j.id.startsWith('iryo_');
      if (safeCat === 'tai')
        return !j.reqClan && !j.reqElement && j.type === 'tai' && !j.id.startsWith('iryo_');
      if (safeCat === 'gen') return !j.reqClan && !j.reqElement && j.type === 'gen';
      return true;
    });
  }, [available, safeCat]);

  const treeLayout = useMemo(() => {
    const childrenMap: Record<string, JutsuDef[]> = {};
    const roots: JutsuDef[] = [];
    catItems.forEach((j) => {
      if (j.reqJutsu && catItems.some((p) => p.id === j.reqJutsu)) {
        if (!childrenMap[j.reqJutsu]) childrenMap[j.reqJutsu] = [];
        childrenMap[j.reqJutsu].push(j);
      } else {
        roots.push(j);
      }
    });
    const nodes: Record<string, { j: JutsuDef; col: number; depth: number }> = {};
    const edges: Array<{ from: string; to: string }> = [];
    let nextLeafCol = 0;

    const layout = (node: JutsuDef, depth: number) => {
      const kids = (childrenMap[node.id] || []).sort((a, b) => a.minLvl - b.minLvl);
      if (kids.length === 0) {
        nodes[node.id] = { j: node, col: nextLeafCol, depth };
        nextLeafCol += 1;
      } else {
        kids.forEach((k) => {
          layout(k, depth + 1);
          edges.push({ from: node.id, to: k.id });
        });
        const firstCol = nodes[kids[0].id].col;
        const lastCol = nodes[kids[kids.length - 1].id].col;
        nodes[node.id] = { j: node, col: (firstCol + lastCol) / 2, depth };
      }
    };

    roots.forEach((r) => layout(r, 0));
    const maxDepth = Math.max(...Object.values(nodes).map((n) => n.depth), 0);
    const colW = 204;
    const rowH = 128;
    const canvasW = Math.max(430, Math.max(nextLeafCol, 1) * colW + 32);
    const canvasH = (maxDepth + 1) * rowH + 34;
    return { nodes, edges, colW, rowH, canvasW, canvasH };
  }, [catItems]);

  const selectedJutsu = catItems.find((j) => j.id === selectedId) || catItems[0] || null;

  return (
    <section className="panel-parchment rounded-xl p-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c9ab80] pb-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#2b1c12]">Accademia Ninja</h2>
          <p className="text-xs text-[#694d34] flex items-center gap-1.5 mt-0.5 tabular-nums">
            <RyoIcon size={15} />
            <span>
              Ryo disponibili: <strong className="text-[#7c2d12]">{player.ryo}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Tecniche apprese: <strong>{player.jutsus.length}</strong>
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {lastUndo && lastUndo.shop === 'academy' && (
            <button
              type="button"
              onClick={onUndoLastPurchase}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-100 hover:bg-amber-200 border border-amber-500 text-amber-950 text-xs font-bold transition tabular-nums cursor-pointer"
              title={`Annulla ${lastUndo.label}`}
            >
              <Undo2 className="w-3.5 h-3.5" />
              Annulla: {lastUndo.label} (+{lastUndo.costRyo})
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#4a3624] hover:bg-[#5e452e] text-[#fff6e5] text-xs font-semibold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Torna alla Mappa
          </button>
        </div>
      </div>

      {/* Free Academy Lesson Banner */}
      <div className="rounded-lg bg-[#edf7ee] border border-[#3e8e52] px-4 py-3 flex flex-wrap items-center gap-4">
        {nextLesson && (
          <button
            type="button"
            onClick={() => onStartLesson(nextLesson.key)}
            className="whitespace-nowrap shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#166534] hover:bg-[#15803d] text-white text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <GraduationCap className="w-4 h-4" />
            Inizia Lezione Gratuita
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="font-bold text-[#14532d] text-sm">
            {nextLesson
              ? `Percorso Base Accademia (${player.academyProgress}/3 completate)`
              : "Diploma dell'Accademia conseguito (3/3)"}
          </div>
          <p className="text-xs text-[#235736] mt-0.5">
            {nextLesson
              ? `${nextLesson.title} · Ricompensa: ${nextLesson.reward}`
              : 'Hai già appreso gratuitamente tutte le tecniche fondamentali.'}
          </p>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => {
          const active = cat.id === safeCat;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setActiveCat(cat.id);
                setSelectedId(null);
                setHoveredEffect(null);
                setHoveredPreview(null);
              }}
              className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold border transition cursor-pointer ${
                active
                  ? 'bg-[#8c2d19] border-[#5f1a0c] text-[#fff6e5] shadow-sm'
                  : 'bg-[#f3e5c7] border-[#c4a578] text-[#3a2819] hover:bg-[#e8d5ae]'
              }`}
            >
              {cat.iconKey && <IconBadge raw={cat.iconKey} size={16} />}
              {cat.label}
            </button>
          );
        })}
      </div>

      {safeCat === 'comp' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[...COMPETENCE_CATALOG]
            .sort((a, b) => a.minLvl - b.minLvl)
            .map((c) => {
              const owned = player.competences.includes(c.id);
              const locked = player.level < c.minLvl;
              return (
                <div
                  key={c.id}
                  className="flex flex-col justify-between gap-3 bg-[#fffdf8] border border-[#c9ab80] rounded-xl p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <strong className="text-sm text-[#2a1d13] leading-snug">{c.name}</strong>
                      <span className="text-xs text-[#6d5339] whitespace-nowrap tabular-nums">
                        Liv. {c.minLvl}
                      </span>
                    </div>
                    <p className="text-xs text-[#59402a] mt-1.5 leading-relaxed">{c.desc}</p>
                  </div>
                  <div className="flex items-center justify-end pt-2 border-t border-[#e8d8bc]">
                    {owned ? (
                      <span className="text-xs font-bold text-emerald-700 whitespace-nowrap">
                        Acquisita
                      </span>
                    ) : locked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8c2d19] whitespace-nowrap tabular-nums">
                        <Lock className="w-3.5 h-3.5" />
                        Richiede Liv. {c.minLvl}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onBuyCompetence(c.id)}
                        className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#8c2d19] hover:bg-[#a6361f] text-[#fff6e5] text-xs font-bold tabular-nums cursor-pointer"
                      >
                        Impara · <RyoIcon size={14} /> {c.costRyo}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Role Filter */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#4a3421]">Filtra ruolo:</span>
            <div className="flex flex-wrap gap-1 p-1 bg-[#e8d8b9] rounded-lg border border-[#c9ab80]">
              {([
                { id: 'all', label: 'Tutte' },
                { id: 'offensiva', label: 'Offensiva' },
                { id: 'difensiva', label: 'Difensiva' },
                { id: 'controllo', label: 'Controllo' },
                { id: 'supporto', label: 'Supporto' },
                { id: 'esplorazione', label: 'Esplorazione' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRoleFilter(f.id)}
                  className={`whitespace-nowrap px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                    roleFilter === f.id
                      ? 'bg-[#fffaf0] text-[#2b1c12] shadow-sm'
                      : 'text-[#5b412a] hover:text-[#2b1c12]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2-Column Split: Tree left, Compact Sticky Detail right */}
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.12fr)_minmax(380px,0.88fr)] gap-4 items-start">
            {/* Technique Tree */}
            <div className="rounded-xl bg-[#e7d7b9] border border-[#b8986b] p-3 overflow-x-auto">
              <div
                className="relative mx-auto"
                style={{ width: treeLayout.canvasW, height: treeLayout.canvasH }}
              >
                <svg width={treeLayout.canvasW} height={treeLayout.canvasH} className="absolute inset-0">
                  {treeLayout.edges.map((e) => {
                    const p1 = treeLayout.nodes[e.from];
                    const p2 = treeLayout.nodes[e.to];
                    const x1 = 16 + p1.col * treeLayout.colW + treeLayout.colW / 2;
                    const y1 = 16 + p1.depth * treeLayout.rowH + 46;
                    const x2 = 16 + p2.col * treeLayout.colW + treeLayout.colW / 2;
                    const y2 = 16 + p2.depth * treeLayout.rowH + 46;
                    const parentOwned = player.jutsus.includes(e.from);
                    return (
                      <path
                        key={`${e.from}-${e.to}`}
                        d={`M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`}
                        fill="none"
                        stroke={parentOwned ? '#15803d' : '#9c8360'}
                        strokeWidth={3}
                        strokeDasharray={parentOwned ? undefined : '6 5'}
                      />
                    );
                  })}
                </svg>

                {Object.values(treeLayout.nodes).map(({ j, col, depth }) => {
                  const owned = player.jutsus.includes(j.id);
                  const info = getJutsuStats(j, effStats, player.jutsuLevels);
                  const roles = getJutsuRoles(j);
                  const statReq = getJutsuStatReq(j);
                  const locked =
                    player.level < j.minLvl ||
                    Boolean(statReq && effStats[statReq.stat] < statReq.val) ||
                    Boolean(j.reqJutsu && !player.jutsus.includes(j.reqJutsu));
                  const isSelected = selectedJutsu?.id === j.id;
                  const dimmed = roleFilter !== 'all' && !roles.includes(roleFilter);

                  const x = 16 + col * treeLayout.colW + (treeLayout.colW - 190) / 2;
                  const y = 16 + depth * treeLayout.rowH;

                  const border = isSelected
                    ? '#0284c7'
                    : owned
                    ? '#16a34a'
                    : !locked
                    ? '#b45309'
                    : '#a89578';
                  const bg = owned ? '#ecfdf5' : !locked ? '#fffdf8' : '#efe5d3';

                  return (
                    <button
                      key={j.id}
                      type="button"
                      onMouseEnter={(e) =>
                        setHoveredPreview({
                          jutsu: j,
                          rect: e.currentTarget.getBoundingClientRect(),
                        })
                      }
                      onMouseLeave={() => setHoveredPreview(null)}
                      onFocus={(e) =>
                        setHoveredPreview({
                          jutsu: j,
                          rect: e.currentTarget.getBoundingClientRect(),
                        })
                      }
                      onBlur={() => setHoveredPreview(null)}
                      onClick={() => {
                        setSelectedId(j.id);
                        setHoveredEffect(null);
                        setHoveredPreview(null);
                      }}
                      style={{
                        left: x,
                        top: y,
                        width: 190,
                        borderColor: border,
                        backgroundColor: bg,
                        opacity: dimmed ? 0.28 : 1,
                      }}
                      className={`absolute text-left p-2.5 rounded-xl border-2 text-[#2b1c12] transition shadow-sm hover:shadow-md cursor-pointer ${
                        isSelected ? 'ring-2 ring-sky-400/60' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1 text-[9.5px] font-bold mb-1">
                        {roles.map((r) => {
                          const meta = ROLE_META[r];
                          return (
                            <span
                              key={r}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded leading-none"
                              style={{ backgroundColor: meta.bg, color: meta.text }}
                            >
                              <RoleIcon role={r} className="w-2.5 h-2.5" />
                              {meta.label}
                            </span>
                          );
                        })}
                        <span className="ml-auto text-[10px] text-[#694d34] tabular-nums">
                          Liv. {j.minLvl}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 min-h-[28px]">
                        {(j.reqElement || j.reqClan) && (
                          <IconBadge raw={j.reqElement || j.reqClan} size={18} />
                        )}
                        <span className="text-[11px] font-bold leading-tight line-clamp-2 text-[#261a10]">
                          {j.name}
                        </span>
                      </div>

                      <div className="mt-1.5 pt-1 border-t border-[#dfd0b3] flex items-center justify-between text-[10px] font-bold tabular-nums">
                        <span className="text-sky-800 inline-flex items-center gap-0.5">
                          <Droplets className="w-2.5 h-2.5" />
                          {info.finalChakra}
                        </span>
                        {owned ? (
                          <span className="text-emerald-700">Maestria {info.mastery}/5</span>
                        ) : !locked ? (
                          <span className="text-[#8c2d19] inline-flex items-center gap-1">
                            <RyoIcon size={11} />
                            {j.costRyo}
                          </span>
                        ) : (
                          <span className="text-[#78634a] inline-flex items-center gap-0.5">
                            <Lock className="w-2.5 h-2.5" />
                            Bloccata
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Jutsu Compact Detail Card */}
            {selectedJutsu &&
              (() => {
                const owned = player.jutsus.includes(selectedJutsu.id);
                const info = getJutsuStats(selectedJutsu, effStats, player.jutsuLevels);
                const roles = getJutsuRoles(selectedJutsu);
                const actionType = getJutsuActionType(selectedJutsu);
                const actionMeta = ACTION_META[actionType];
                const statReq = getJutsuStatReq(selectedJutsu);
                const missLvl = player.level < selectedJutsu.minLvl;
                const missStat = Boolean(statReq && effStats[statReq.stat] < statReq.val);
                const missReq = Boolean(
                  selectedJutsu.reqJutsu && !player.jutsus.includes(selectedJutsu.reqJutsu)
                );
                const locked = missLvl || missStat || missReq;
                const reqName = selectedJutsu.reqJutsu
                  ? available.find((x) => x.id === selectedJutsu.reqJutsu)?.name ||
                    selectedJutsu.reqJutsu
                  : '';
                const upgCost = Math.round((selectedJutsu.costRyo * 0.6 + 50) * info.mastery);
                const masterySteps = buildMasterySteps(selectedJutsu, info, effStats.nin);

                // Collect unique effect chips for Dettagli effetti (shown ONCE below description!)
                const effectChips: Array<{ key: ActiveEffectKey; label: string; color: string }> = [];
                const pushStatus = (sid?: StatusId) => {
                  if (!sid) return;
                  if (effectChips.some((c) => c.key.kind === 'status' && c.key.id === sid)) return;
                  const st = STATUS_CATALOG[sid];
                  effectChips.push({ key: { kind: 'status', id: sid }, label: st.name, color: st.color });
                };
                const pushGlossary = (gid: string) => {
                  if (effectChips.some((c) => c.key.kind === 'glossary' && c.key.id === gid)) return;
                  const g = EFFECT_GLOSSARY[gid];
                  if (!g) return;
                  effectChips.push({ key: { kind: 'glossary', id: gid }, label: g.label, color: g.color });
                };
                pushStatus(selectedJutsu.statusId);
                pushStatus(selectedJutsu.statusChance);
                pushStatus(selectedJutsu.extraStatusId);
                if (selectedJutsu.concentration) pushGlossary('concentrazione');
                if (selectedJutsu.maintenance) pushGlossary('mantenimento');
                if (actionMeta.glossaryKey) pushGlossary(actionMeta.glossaryKey);

                // Unified Requirements List
                const requirements: Array<{ label: string; ok: boolean }> = [
                  { label: `Livello ${selectedJutsu.minLvl}`, ok: !missLvl },
                ];
                if (statReq) {
                  requirements.push({
                    label: `${STAT_LABELS[statReq.stat]} ${statReq.val} (hai ${effStats[statReq.stat]})`,
                    ok: !missStat,
                  });
                }
                if (selectedJutsu.reqElement) {
                  requirements.push({
                    label: `Elemento ${selectedJutsu.reqElement}`,
                    ok: player.element.includes(selectedJutsu.reqElement),
                  });
                }
                if (selectedJutsu.reqClan) {
                  requirements.push({
                    label: 'Tecnica innata del clan',
                    ok: player.clanId === selectedJutsu.reqClan,
                  });
                }
                if (selectedJutsu.reqJutsu) {
                  requirements.push({
                    label: `Richiede: ${reqName}`,
                    ok: !missReq,
                  });
                }

                // Hover tooltip content
                const hoveredBox =
                  hoveredEffect?.kind === 'status'
                    ? getStatusTailoredDetail(hoveredEffect.id, info.finalPotency, info.finalDotDmg)
                    : hoveredEffect?.kind === 'glossary' && EFFECT_GLOSSARY[hoveredEffect.id]
                    ? {
                        title: EFFECT_GLOSSARY[hoveredEffect.id].label,
                        color: EFFECT_GLOSSARY[hoveredEffect.id].color,
                        summary: EFFECT_GLOSSARY[hoveredEffect.id].desc,
                      }
                    : null;

                return (
                  <div className="xl:sticky xl:top-16">
                    <JutsuDetailCard
                      player={player}
                      jutsu={selectedJutsu}
                      extraHeaderSlot={
                        <div className="flex flex-wrap justify-end gap-1 shrink-0 max-w-[140px]">
                          {roles.map((r) => {
                            const meta = ROLE_META[r];
                            return (
                              <span
                                key={r}
                                className="inline-flex items-center gap-0.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded leading-none"
                                style={{ backgroundColor: meta.bg, color: meta.text }}
                              >
                                <RoleIcon role={r} className="w-2.5 h-2.5" />
                                {JUTSU_ROLE_LABELS[r]}
                              </span>
                            );
                          })}
                        </div>
                      }
                      footerSlot={
                        <div className="flex flex-col gap-2 pt-2 border-t border-slate-700/70">
                          {/* Dettagli effetti chips */}
                          {effectChips.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-400 mr-0.5">
                                Dettagli effetti:
                              </span>
                              {effectChips.map((chip) => {
                                const isActive =
                                  hoveredEffect?.kind === chip.key.kind &&
                                  hoveredEffect.id === chip.key.id;
                                return (
                                  <button
                                    key={`${chip.key.kind}-${chip.key.id}`}
                                    type="button"
                                    onMouseEnter={() => setHoveredEffect(chip.key)}
                                    onMouseLeave={() => setHoveredEffect(null)}
                                    onFocus={() => setHoveredEffect(chip.key)}
                                    onBlur={() => setHoveredEffect(null)}
                                    onClick={() => setHoveredEffect(isActive ? null : chip.key)}
                                    style={{
                                      borderColor: chip.color,
                                      backgroundColor: isActive ? chip.color : '#1b212a',
                                      color: isActive ? '#ffffff' : '#e2e8f0',
                                    }}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold transition cursor-help"
                                  >
                                    <Info className="w-2.5 h-2.5 shrink-0" />
                                    {chip.label}
                                  </button>
                                );
                              })}
                              {hoveredBox && (
                                <div
                                  style={{ borderColor: hoveredBox.color }}
                                  className="w-full mt-1 rounded-md border bg-[#0f1318] px-2.5 py-1.5 text-[11px] pointer-events-none"
                                >
                                  <strong style={{ color: hoveredBox.color }} className="mr-1.5">
                                    {hoveredBox.title}:
                                  </strong>
                                  <span className="text-slate-200 leading-snug">
                                    {hoveredBox.summary}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Requirements */}
                          <div className="rounded-md bg-[#1b212a] border border-slate-700/80 px-2.5 py-1.5 text-[11px]">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                                Requisiti:
                              </span>
                              {requirements.map((req, i) => (
                                <span
                                  key={i}
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    req.ok ? 'text-emerald-300' : 'text-red-300'
                                  }`}
                                >
                                  {req.ok ? (
                                    <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-400" />
                                  ) : (
                                    <Lock className="w-3 h-3 shrink-0 text-red-400" />
                                  )}
                                  {req.label}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Buy / Upgrade Button */}
                          {locked ? (
                            <div className="rounded-md bg-red-950/60 border border-red-500/50 px-2.5 py-1.5 text-[11px] font-semibold text-red-200 flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>Soddisfa tutti i requisiti per apprendere questa tecnica.</span>
                            </div>
                          ) : !owned ? (
                            <button
                              type="button"
                              onClick={() => onBuyJutsu(selectedJutsu.id)}
                              className="w-full py-2 px-4 rounded-lg bg-[#b45309] hover:bg-[#d97706] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition tabular-nums cursor-pointer"
                            >
                              <span>Impara Tecnica</span>
                              <span aria-hidden="true">·</span>
                              <RyoIcon size={15} />
                              <span>{selectedJutsu.costRyo} Ryo</span>
                            </button>
                          ) : selectedJutsu.utility ? (
                            <div className="rounded-md bg-emerald-950/60 border border-emerald-500/50 px-3 py-1.5 text-xs font-bold text-emerald-200 text-center">
                              Tecnica di esplorazione già appresa
                            </div>
                          ) : info.mastery < 5 ? (
                            <button
                              type="button"
                              onClick={() => onUpgradeJutsu(selectedJutsu.id, upgCost)}
                              className="w-full py-2 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition tabular-nums cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Potenzia a Liv. {info.mastery + 1}/5</span>
                              <span aria-hidden="true">·</span>
                              <RyoIcon size={15} />
                              <span>{upgCost}</span>
                            </button>
                          ) : (
                            <div className="rounded-md bg-amber-950/60 border border-amber-500/50 px-3 py-1.5 text-xs font-bold text-amber-200 text-center">
                              Maestria massima raggiunta (5/5)
                            </div>
                          )}

                          {/* Mastery Progression Lv.1-5 */}
                          {!selectedJutsu.utility && (
                            <div className="flex flex-col gap-1 pt-0.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Progressione Maestria
                              </span>
                              <div className="flex flex-col gap-1 text-[11px] tabular-nums">
                                {masterySteps.map((st) => {
                                  const unlocked = owned && info.mastery >= st.lv;
                                  const next = owned && info.mastery + 1 === st.lv;
                                  return (
                                    <div
                                      key={st.lv}
                                      className={`grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2 px-2 py-1 rounded-md border leading-tight ${
                                        unlocked
                                          ? 'bg-emerald-950/55 border-emerald-500/55 text-emerald-100'
                                          : next
                                          ? 'bg-amber-950/55 border-amber-500/55 text-amber-100'
                                          : 'bg-[#1b212a] border-slate-700/80 text-slate-300'
                                      }`}
                                    >
                                      <strong className="font-bold whitespace-nowrap">
                                        Liv. {st.lv}
                                      </strong>
                                      <span>
                                        <BoldMarkdown text={st.text} />
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      }
                    />
                  </div>
                );
              })()}
          </div>
        </div>
      )}
      {hoveredPreview &&
        (() => {
          const cardW = 300;
          const cardH = 212;
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
          const r = hoveredPreview.rect;
          let left = r.right + 12;
          if (left + cardW > vw - 12) {
            left = Math.max(12, r.left - cardW - 12);
          }
          const top = Math.max(58, Math.min(vh - cardH - 12, r.top - 10));
          return (
            <div
              className="fixed z-50 pointer-events-none"
              style={{ left, top }}
            >
              <JutsuAnimPreview player={player} jutsu={hoveredPreview.jutsu} />
            </div>
          );
        })()}
    </section>
  );
}
