import type { ReactNode } from 'react';
import {
  Clock,
  Crosshair,
  Droplets,
  Eye,
  EyeOff,
  Flame,
  Heart,
  Hourglass,
  Shield,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { STATUS_CATALOG } from '../game/items';
import {
  ACTION_TYPE_LABELS,
  formatAreaLabel,
  formatJutsuElementBadge,
  getJutsuActionType,
  getJutsuAreaSpec,
  getJutsuStats,
  getJutsuTacticalSpec,
  previewJutsuImpactDamage,
} from '../game/jutsus';
import { getDerivedStats, getEffectiveStats } from '../game/rules';
import type { JutsuDef, Player, StatusId } from '../game/types';
import { AreaPatternSvg } from './AreaPatternSvg';
import { IconBadge } from './IconBadge';

interface JutsuDetailCardProps {
  player: Player;
  jutsu: JutsuDef;
  cooldownLeft?: number;
  isBlinded?: boolean;
  compact?: boolean;
  extraHeaderSlot?: ReactNode;
  children?: ReactNode;
  footerSlot?: ReactNode;
}

const ELEMENT_COLOR: Record<string, string> = {
  Fuoco: '#f97316',
  Acqua: '#38bdf8',
  Vento: '#34d399',
  Terra: '#d6a25c',
  Fulmine: '#a78bfa',
};

function getPatternRangeText(j: JutsuDef, finalRange: string, isBlinded = false): {
  label: string;
  rangeTxt: string;
  requiresLoS: boolean;
  linearCast: boolean;
} {
  const tac = getJutsuTacticalSpec(j, finalRange);
  const spec = getJutsuAreaSpec(j);
  const maxC = isBlinded && tac.maxRangeCells > 2 ? 2 : tac.maxRangeCells;
  const minC = maxC === 0 ? 0 : Math.min(tac.minRangeCells, maxC);
  const rangeTxt =
    maxC === 0 ? '0' : minC === maxC ? `${minC}` : `${minC}–${maxC}`;
  const shapeLabel = spec && spec.shape !== 'SINGLE' ? formatAreaLabel(spec) : 'Singolo';
  return {
    label: maxC === 0 ? `${shapeLabel} (Sé)` : `${shapeLabel} ${rangeTxt}`,
    rangeTxt: maxC === 0 ? '0 caselle' : `${rangeTxt} ${maxC === 1 ? 'casella' : 'caselle'}`,
    requiresLoS: tac.requiresLoS,
    linearCast: tac.linearCast,
  };
}

/**
 * Unified dark Wakfu-style technique card used both for Combat Hover Tooltips
 * and Academy technique detail panels.
 */
export function JutsuDetailCard({
  player,
  jutsu,
  cooldownLeft = 0,
  isBlinded = false,
  compact = false,
  extraHeaderSlot,
  children,
  footerSlot,
}: JutsuDetailCardProps) {
  const effStats = getEffectiveStats(player);
  const derived = getDerivedStats(player);
  const info = getJutsuStats(jutsu, effStats, player.jutsuLevels);
  const areaSpec = getJutsuAreaSpec(jutsu);
  const actionType = getJutsuActionType(jutsu);
  const patternInfo = getPatternRangeText(jutsu, info.finalRange, isBlinded);
  const elementLabel = jutsu.reqElement
    ? formatJutsuElementBadge(jutsu.reqElement)
    : jutsu.reqClan
    ? 'Clan'
    : jutsu.type === 'tai'
    ? 'Taijutsu'
    : jutsu.type === 'gen'
    ? 'Genjutsu'
    : 'Ninjutsu';
  const accentHex =
    (jutsu.reqElement && ELEMENT_COLOR[jutsu.reqElement]) ||
    (jutsu.category === 'heal'
      ? '#34d399'
      : jutsu.category === 'debuff' || jutsu.type === 'gen'
      ? '#c084fc'
      : jutsu.category === 'reaction'
      ? '#2dd4bf'
      : jutsu.category === 'buff'
      ? '#fbbf24'
      : '#38bdf8');

  const isGenjutsu = jutsu.type === 'gen';
  const isDamage = jutsu.category === 'damage' && !isGenjutsu;
  const isHeal = jutsu.category === 'heal';
  const healAmt = info.finalDmg > 0 ? info.finalDmg : Math.round(info.finalPa * 2);
  const previewDmg = isDamage
    ? previewJutsuImpactDamage(jutsu, effStats, derived.affinities, player.jutsuLevels)
    : 0;
  const previewMin = previewDmg > 0 ? Math.max(1, Math.round(previewDmg * 0.9)) : 0;
  const previewMax = previewDmg > 0 ? Math.max(previewMin, Math.round(previewDmg * 1.1)) : 0;

  const effectsList: Array<{ label: string; tone: string }> = [];
  if (isDamage) {
    effectsList.push({
      label: `Danni stimati: ${previewMin}–${previewMax} PV (base ${info.finalDmg}) · Critico ×1.35`,
      tone: 'text-red-300',
    });
  } else if (isGenjutsu && !jutsu.utility) {
    effectsList.push({
      label: `Genjutsu: 0 danni all'impatto (Controllo / DoT mentale)`,
      tone: 'text-fuchsia-200',
    });
  } else if (isHeal) {
    effectsList.push({
      label: `Cura: +${healAmt} PV${jutsu.cleanse ? ' + Purifica status' : ''}`,
      tone: 'text-emerald-300',
    });
  } else if (jutsu.category === 'buff' || jutsu.category === 'reaction') {
    const statLabel =
      jutsu.bonusStat === 'defAll'
        ? '% Res. Fisica e Elementali'
        : jutsu.bonusStat === 'defTai'
        ? '% Res. Fisica'
        : jutsu.bonusStat === 'speedAndHit'
        ? 'PM e % Critico'
        : jutsu.bonusStat === 'hit'
        ? '% Critico'
        : jutsu.bonusStat === 'byakugo'
        ? '% Resistenze e % Critico'
        : 'Bonus';
    const displayBonus =
      jutsu.bonusStat === 'defTai'
        ? `+${Math.max(10, info.finalBonusVal * 5)}%`
        : jutsu.bonusStat === 'defAll' || jutsu.bonusStat === 'byakugo'
        ? `+${Math.max(8, info.finalBonusVal * 4)}%`
        : jutsu.bonusStat === 'hit'
        ? `+${Math.max(6, info.finalBonusVal * 4)}%`
        : `+${info.finalBonusVal}`;
    effectsList.push({
      label: `${statLabel.replace(/^%\s*/, '')}: ${displayBonus} (${info.finalDuration} ${info.finalDuration === 1 ? 'turno' : 'turni'})`,
      tone: 'text-amber-200',
    });
  }

  const addStatusLine = (sid?: StatusId, isChance = false) => {
    if (!sid || !STATUS_CATALOG[sid]) return;
    const st = STATUS_CATALOG[sid];
    const dotPart = jutsu.dotDmg && sid === jutsu.statusId ? ` · ${info.finalDotDmg} PV/t` : '';
    effectsList.push({
      label: `${isChance ? 'Critico: ' : ''}${st.name} (${info.finalDuration}t${dotPart})`,
      tone: 'text-fuchsia-300',
    });
  };
  addStatusLine(jutsu.statusId, false);
  addStatusLine(jutsu.extraStatusId, false);
  addStatusLine(jutsu.statusChance, true);

  if (jutsu.pushCells) {
    effectsList.push({
      label: `Spinta: ${jutsu.pushCells} ${jutsu.pushCells === 1 ? 'casella' : 'caselle'} (danni da collisione)`,
      tone: 'text-amber-300',
    });
  }
  if (jutsu.pullCells) {
    effectsList.push({
      label: `Attrazione: ${jutsu.pullCells} ${jutsu.pullCells === 1 ? 'casella' : 'caselle'}`,
      tone: 'text-sky-300',
    });
  }
  if (jutsu.apLoss) {
    effectsList.push({
      label: `Riduce PA: −${jutsu.apLoss} PA al prossimo turno`,
      tone: 'text-purple-300',
    });
  }
  if (jutsu.pmLoss) {
    effectsList.push({
      label: `Riduce PM: −${jutsu.pmLoss} PM`,
      tone: 'text-teal-300',
    });
  }
  if (jutsu.glyphSpec) {
    effectsList.push({
      label: `Glifo: ${jutsu.glyphSpec.name} (${jutsu.glyphSpec.duration}t) — ${jutsu.glyphSpec.effectSummary}`,
      tone: 'text-cyan-300',
    });
  }

  if (jutsu.concentration) {
    effectsList.push({ label: 'Richiede Concentrazione', tone: 'text-sky-300' });
  }
  if (jutsu.maintenance) {
    effectsList.push({
      label: `Mantenimento: ${jutsu.upkeepChakra || 8} PC/turno`,
      tone: 'text-cyan-300',
    });
  }
  if (!jutsu.utility) {
    effectsList.push({
      label:
        actionType === 'reaction'
          ? 'Prende in prestito 2 PA dal turno successivo'
          : actionType === 'movement'
          ? 'Consuma PM invece di PA'
          : 'Colpisce al 100% in portata/LoS (cap −2 PA / −2 PM da controllo)',
      tone: 'text-slate-400',
    });
  }

  const actionIcon =
    actionType === 'normal' ? (
      <Star className="w-3 h-3 text-sky-300 fill-sky-300/30 shrink-0" />
    ) : actionType === 'movement' ? (
      <Zap className="w-3 h-3 text-emerald-300 fill-emerald-300/30 shrink-0" />
    ) : actionType === 'reaction' ? (
      <Shield className="w-3 h-3 text-teal-300 shrink-0" />
    ) : (
      <Sparkles className="w-3 h-3 text-slate-300 shrink-0" />
    );

  const actionShort =
    actionType === 'utility'
      ? 'Esplorazione'
      : actionType === 'reaction'
      ? `${info.finalPa || 2} PA (prest.)`
      : actionType === 'movement'
      ? `${info.finalPm} PM`
      : `${info.finalPa} PA${info.finalPm > 0 ? ` + ${info.finalPm} PM` : ''}`;

  return (
    <div
      className={`rounded-lg bg-[#14181e]/97 border border-[#3a4654] text-slate-100 shadow-2xl flex flex-col ${
        compact ? 'gap-2 p-2.5' : 'gap-2.5 p-3.5'
      }`}
    >
      {/* 1. INTESTAZIONE: Nome, Elemento, Costo esatto */}
      <div className="flex flex-col gap-1.5 pb-2 border-b border-slate-700/70">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="shrink-0 w-9 h-9 rounded-md bg-[#1e252e] border flex items-center justify-center"
              style={{ borderColor: accentHex }}
            >
              <IconBadge raw={jutsu.reqElement || jutsu.reqClan || jutsu.name} size={24} />
            </div>
            <div className="min-w-0">
              <h3 className={`font-display font-bold text-slate-50 leading-tight ${compact ? 'text-[13px]' : 'text-base'}`}>
                {jutsu.name}
              </h3>
              <div className="flex flex-wrap items-center gap-x-1.5 text-[10.5px] text-slate-400 mt-0.5 tabular-nums">
                <span style={{ color: accentHex }} className="font-semibold">
                  {elementLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{ACTION_TYPE_LABELS[actionType]}</span>
                <span aria-hidden="true">·</span>
                <span>Maestria {info.mastery}/5</span>
              </div>
            </div>
          </div>
          {extraHeaderSlot}
        </div>

        {/* Cost strip: Action · Chakra · Cooldown · (Duration) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tabular-nums pt-0.5">
          <span className="inline-flex items-center gap-1 text-slate-200">
            {actionIcon}
            {actionShort}
          </span>
          <span className="inline-flex items-center gap-1 text-cyan-300">
            <Droplets className="w-3 h-3 shrink-0" />
            {info.finalChakra} PC
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <Clock className="w-3 h-3 shrink-0" />
            {info.finalCd === 0 ? '0t' : `${info.finalCd}t`}
            {cooldownLeft > 0 ? <span className="text-red-300">(att. {cooldownLeft})</span> : null}
          </span>
          {!isDamage && !isHeal && !jutsu.utility && (
            <span className="inline-flex items-center gap-1 text-violet-300">
              <Hourglass className="w-3 h-3 shrink-0" />
              {info.finalDuration}t
            </span>
          )}
        </div>
      </div>

      {/* 2. RIGA PORTATA / AREA + LoS + MINI-DIAGRAMMA SVG */}
      <div className="flex items-center justify-between gap-2.5 rounded-md bg-[#1b212a] border border-slate-700/80 px-2.5 py-1.5">
        <div className="min-w-0 flex flex-col gap-0.5 text-[11px] tabular-nums">
          <div className="flex items-center gap-1.5 font-bold text-sky-200">
            <Crosshair className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">{patternInfo.label}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 text-[10.5px] text-slate-300">
            <span className={`inline-flex items-center gap-1 ${patternInfo.requiresLoS ? 'text-amber-300' : 'text-emerald-300'}`}>
              {patternInfo.requiresLoS ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              LoS: {patternInfo.requiresLoS ? 'Sì' : 'No'}
            </span>
            <span aria-hidden="true">·</span>
            <span className={patternInfo.linearCast ? 'text-rose-300' : 'text-slate-300'}>
              {patternInfo.linearCast ? 'Linea retta' : 'Libero'}
            </span>
          </div>
        </div>
        <AreaPatternSvg
          spec={areaSpec}
          size={compact ? 'sm' : 'md'}
          accent={areaSpec && areaSpec.shape !== 'SINGLE' ? 'orange' : 'cyan'}
        />
      </div>

      {/* Optional slot (e.g. Academy animation preview, requirements, action button) */}
      {children}

      {/* 3. SEZIONE EFFETTI E CONDIZIONI */}
      <div className="flex flex-col gap-1">
        <div className="text-[10px] font-bold tracking-wider text-slate-400">
          Effetti e condizioni
        </div>
        <ul className="flex flex-col gap-1 text-[11px] leading-snug tabular-nums">
          {effectsList.map((ef, idx) => (
            <li key={idx} className={`flex items-start gap-1.5 ${ef.tone}`}>
              {isHeal && idx === 0 ? (
                <Heart className="w-3 h-3 mt-0.5 shrink-0" />
              ) : isDamage && idx === 0 ? (
                <Flame className="w-3 h-3 mt-0.5 shrink-0" />
              ) : (
                <span className="mt-1.5 w-1 h-1 rounded-full bg-current shrink-0 opacity-75" />
              )}
              <span>{ef.label}</span>
            </li>
          ))}
        </ul>
        {jutsu.desc && !compact && (
          <p className="text-[11px] text-slate-300/90 leading-relaxed pt-1 border-t border-slate-800 mt-1">
            {jutsu.desc}
          </p>
        )}
      </div>

      {footerSlot}
    </div>
  );
}
