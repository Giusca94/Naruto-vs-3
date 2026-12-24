import React, { useState } from 'react';
import {
  Flame,
  CloudFog,
  Droplets,
  EyeOff,
  Moon,
  Zap,
  Lock,
  ShieldAlert,
  AlertTriangle,
  Footprints,
  Shield,
  Sparkles,
  Wind,
  Crosshair,
  Gauge,
} from 'lucide-react';
import type { ActiveEffect, StatusId } from '../game/types';
import { STATUS_CATALOG } from '../game/items';

interface ActiveStatusBarProps {
  effects: ActiveEffect[];
  compact?: boolean;
  className?: string;
}

type StatusTone = 'buff' | 'debuff' | 'dot' | 'aura' | 'control';

interface StatusVisual {
  icon: React.ComponentType<{ className?: string }>;
  tone: StatusTone;
  label: string;
  desc: string;
}

function getStatusVisual(effect: ActiveEffect): StatusVisual {
  const sid: StatusId | undefined = effect.statusId;
  const cat = sid ? STATUS_CATALOG[sid] : undefined;

  if (sid === 'burned' || sid === 'in_lava') {
    return {
      icon: Flame,
      tone: sid === 'in_lava' ? 'aura' : 'dot',
      label: cat?.name || effect.name || 'Fuoco',
      desc: effect.customDesc || (effect.dotDmg ? `${cat?.desc || 'Danni da fuoco'} (${effect.dotDmg} PV/t)` : cat?.desc || 'Danni da fuoco per turno.'),
    };
  }
  if (sid === 'bleeding' as string) {
    return {
      icon: Droplets,
      tone: 'dot',
      label: cat?.name || effect.name || 'Emorragia',
      desc: effect.customDesc || cat?.desc || 'Danni continui per turno.',
    };
  }
  if (sid === 'in_mist' || sid === 'in_ash') {
    return {
      icon: CloudFog,
      tone: 'aura',
      label: cat?.name || effect.name || 'Aura di Zona',
      desc: effect.customDesc || cat?.desc || 'Effetto di zona persistente.',
    };
  }
  if (sid === 'in_swamp' || sid === 'slowed') {
    return {
      icon: Droplets,
      tone: sid === 'in_swamp' ? 'aura' : 'debuff',
      label: cat?.name || effect.name || 'Rallentato',
      desc: effect.customDesc || cat?.desc || 'Movimento ridotto.',
    };
  }
  if (sid === 'in_darkness' || sid === 'blinded') {
    return {
      icon: EyeOff,
      tone: sid === 'in_darkness' ? 'aura' : 'debuff',
      label: cat?.name || effect.name || 'Accecato',
      desc: effect.customDesc || cat?.desc || 'Portata e visuale ridotte.',
    };
  }
  if (sid === 'in_nirvana') {
    return {
      icon: Moon,
      tone: 'aura',
      label: cat?.name || effect.name || 'Nirvana',
      desc: effect.customDesc || cat?.desc || 'Torpore del Nirvana: -1 PA.',
    };
  }
  if (sid === 'paralyzed') {
    return {
      icon: Zap,
      tone: 'control',
      label: cat?.name || effect.name || 'Paralizzato',
      desc: effect.customDesc || cat?.desc || 'Reazioni bloccate e movimento ridotto.',
    };
  }
  if (sid === 'immobilized') {
    return {
      icon: Lock,
      tone: 'control',
      label: cat?.name || effect.name || 'Immobilizzato',
      desc: effect.customDesc || cat?.desc || 'Bloccato sulla casella.',
    };
  }
  if (sid === 'exposed') {
    return {
      icon: ShieldAlert,
      tone: 'debuff',
      label: cat?.name || effect.name || 'Esposto',
      desc: effect.customDesc || cat?.desc || 'Difese ridotte.',
    };
  }
  if (sid === 'ap_debt') {
    return {
      icon: AlertTriangle,
      tone: 'control',
      label: cat?.name || effect.name || 'Debito PA',
      desc: effect.customDesc || cat?.desc || 'Azioni Principali ridotte.',
    };
  }
  if (sid === 'pm_reduced') {
    return {
      icon: Footprints,
      tone: 'debuff',
      label: cat?.name || effect.name || 'PM Ridotti',
      desc: effect.customDesc || cat?.desc || 'Punti Movimento ridotti.',
    };
  }

  // Generic stat buff / debuff fallback
  const pot = effect.potency ?? 0;
  const isDebuff = pot < 0;
  const absPot = Math.abs(pot);
  const sign = pot >= 0 ? `+${pot}` : `${pot}`;
  const label = effect.name || 'Effetto';
  let Icon = Sparkles;
  let desc = effect.customDesc || '';

  if (!desc) {
    switch (effect.stat) {
      case 'defTai':
        Icon = Shield;
        desc = `${sign === '+0' ? `+${Math.max(10, absPot * 5)}` : `${pot > 0 ? '+' : '-'}${Math.max(10, absPot * 5)}`}% Res. Fisica`;
        break;
      case 'defAll':
        Icon = Shield;
        desc = `${pot >= 0 ? '+' : '-'}${Math.max(8, absPot * 4)}% Res. Fisica e Elementali`;
        break;
      case 'hit':
        Icon = Crosshair;
        desc = `${pot >= 0 ? '+' : '-'}${Math.max(6, absPot * 4)}% Probabilità Critico`;
        break;
      case 'speed':
        Icon = Wind;
        desc = `${sign} PM di movimento`;
        break;
      case 'speedAndHit':
        Icon = Gauge;
        desc = `${pot >= 0 ? '+' : '-'}${Math.max(1, Math.round(absPot / 2))} PM e ${pot >= 0 ? '+' : '-'}${Math.max(6, absPot * 4)}% Critico`;
        break;
      case 'byakugo':
        Icon = Sparkles;
        desc = `+${Math.max(10, absPot * 4)}% Difese e +${Math.max(8, absPot * 4)}% Critico`;
        break;
      case 'atkAll':
        Icon = Zap;
        desc = `${sign}% Affinità / Danni`;
        break;
      default:
        Icon = isDebuff ? AlertTriangle : Sparkles;
        desc = effect.dotDmg ? `${label} (${effect.dotDmg} PV/t)` : label;
        break;
    }
  }

  return {
    icon: Icon,
    tone: isDebuff ? 'debuff' : effect.dotDmg ? 'dot' : 'buff',
    label,
    desc,
  };
}

const TONE_CLASSES: Record<StatusTone, string> = {
  buff: 'border-emerald-400/70 bg-emerald-950/90 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.28)]',
  debuff: 'border-amber-400/70 bg-amber-950/90 text-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.25)]',
  dot: 'border-rose-500/80 bg-rose-950/90 text-rose-300 shadow-[0_0_8px_rgba(244,63,94,0.3)]',
  aura: 'border-cyan-400/75 bg-cyan-950/90 text-cyan-200 shadow-[0_0_8px_rgba(34,211,238,0.28)]',
  control: 'border-purple-400/80 bg-purple-950/90 text-purple-200 shadow-[0_0_8px_rgba(192,132,252,0.3)]',
};

const TONE_TITLE: Record<StatusTone, string> = {
  buff: 'text-emerald-300',
  debuff: 'text-amber-300',
  dot: 'text-rose-300',
  aura: 'text-cyan-300',
  control: 'text-purple-300',
};

export const ActiveStatusBar: React.FC<ActiveStatusBarProps> = ({
  effects,
  compact = false,
  className = '',
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (!effects || effects.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center ${compact ? 'gap-0.5' : 'gap-1'} ${className}`}>
      {effects.map((eff) => {
        const visual = getStatusVisual(eff);
        const Icon = visual.icon;
        const isHovered = hoveredId === eff.id;
        const durationLabel = eff.isZoneAura ? '∞' : `${eff.rounds}`;
        const durationText = eff.isZoneAura
          ? 'Finché resti nel glifo'
          : `${eff.rounds} ${eff.rounds === 1 ? 'turno' : 'turni'}`;

        return (
          <div
            key={eff.id}
            className="relative"
            onMouseEnter={() => setHoveredId(eff.id)}
            onMouseLeave={() => setHoveredId((prev) => (prev === eff.id ? null : prev))}
          >
            <div
              className={`relative flex items-center justify-center rounded border transition-transform hover:scale-110 hover:z-20 cursor-help ${
                compact ? 'h-4.5 w-4.5' : 'h-6 w-6'
              } ${TONE_CLASSES[visual.tone]}`}
              title={`${visual.label} (${durationText}) — ${visual.desc}`}
            >
              <Icon className={compact ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'} />
              <span
                className={`absolute -bottom-1 -right-1 rounded-sm bg-slate-950/95 px-0.5 font-mono font-bold leading-none text-white border border-white/20 ${
                  compact ? 'text-[7px]' : 'text-[8px]'
                }`}
              >
                {durationLabel}
              </span>
            </div>

            {isHovered && (
              <div
                className="pointer-events-none absolute bottom-full left-1/2 z-[120] mb-1.5 w-44 -translate-x-1/2 rounded-md border border-slate-600/90 bg-slate-950/95 px-2.5 py-2 text-left shadow-xl backdrop-blur-sm"
                role="tooltip"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className={`text-[11px] font-bold leading-tight ${TONE_TITLE[visual.tone]}`}>
                    {visual.label}
                  </span>
                  <span className="shrink-0 rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] font-semibold text-slate-200">
                    {durationLabel}
                  </span>
                </div>
                <p className="mt-1 text-[10px] leading-snug text-slate-200">{visual.desc}</p>
                <p className="mt-1 border-t border-slate-800 pt-1 text-[9px] text-slate-400">
                  Durata: {durationText}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
