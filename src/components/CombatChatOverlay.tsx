import { useEffect, useRef } from 'react';
import {
  Activity,
  Award,
  Backpack,
  Flame,
  Footprints,
  Heart,
  MessageSquare,
  RotateCcw,
  ScrollText,
  Shield,
  Skull,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import type { CombatLogEntry, CombatLogIcon, LogSegment } from '../game/types';

interface CombatChatOverlayProps {
  logs: CombatLogEntry[];
  statusHint?: string;
  hovered: boolean;
  panelRef: React.RefObject<HTMLDivElement | null>;
  onLeave: () => void;
}

function ChatIcon({ icon }: { icon?: CombatLogIcon }) {
  const cls = 'w-3 h-3 shrink-0 mt-0.5';
  switch (icon) {
    case 'move':
      return <Footprints className={`${cls} text-emerald-400`} />;
    case 'dash':
      return <Wind className={`${cls} text-lime-300`} />;
    case 'attack':
      return <Swords className={`${cls} text-red-400`} />;
    case 'jutsu':
      return <Zap className={`${cls} text-sky-400`} />;
    case 'heal':
      return <Heart className={`${cls} text-emerald-400`} />;
    case 'buff':
      return <Shield className={`${cls} text-amber-300`} />;
    case 'debuff':
      return <Activity className={`${cls} text-fuchsia-400`} />;
    case 'item':
      return <Backpack className={`${cls} text-teal-300`} />;
    case 'reaction':
      return <Shield className={`${cls} text-cyan-300`} />;
    case 'dot':
      return <Flame className={`${cls} text-orange-400`} />;
    case 'turn':
      return <RotateCcw className={`${cls} text-amber-200`} />;
    case 'victory':
      return <Award className={`${cls} text-emerald-300`} />;
    case 'defeat':
      return <Skull className={`${cls} text-red-400`} />;
    case 'dialogue':
      return <MessageSquare className={`${cls} text-amber-200`} />;
    default:
      return <ScrollText className={`${cls} text-slate-300`} />;
  }
}

function segmentClass(seg: LogSegment): string {
  const w = seg.bold ? 'font-bold' : '';
  switch (seg.tone) {
    case 'actor':
      return `${w} text-sky-300`;
    case 'action':
      return `${w} text-amber-200`;
    case 'dmg':
      return `${w} text-red-300`;
    case 'heal':
      return `${w} text-emerald-300`;
    case 'move':
      return `${w} text-lime-300`;
    case 'status':
      return `${w} text-fuchsia-300`;
    case 'cp':
      return `${w} text-cyan-300`;
    case 'gold':
      return `${w} text-amber-300`;
    case 'muted':
      return `${w} text-slate-300/90`;
    default:
      return `${w} text-slate-100`;
  }
}

function inferLogIcon(entry: CombatLogEntry): CombatLogIcon {
  if (entry.icon) return entry.icon;
  if (entry.kind === 'victory') return 'victory';
  if (entry.kind === 'defeat') return 'defeat';
  if (entry.kind === 'dialogue') return 'dialogue';
  if (entry.kind === 'enemy') return 'attack';
  if (entry.kind === 'player') return 'jutsu';
  return 'narrative';
}

/**
 * Dofus/Wakfu-style translucent combat chat overlay:
 * - At rest: 16% background opacity, muted border, pointer-events: none so map clicks pass through.
 * - On hover: smoothly transitions to 88% opacity, shows border, enables scrolling & text selection.
 */
export function CombatChatOverlay({
  logs,
  statusHint,
  hovered,
  panelRef,
  onLeave,
}: CombatChatOverlayProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [logs.length]);

  const recentLogs = logs.slice(-60);

  return (
    <div
      ref={panelRef}
      onMouseLeave={onLeave}
      style={{
        backgroundColor: hovered ? 'rgba(13, 17, 22, 0.88)' : 'rgba(13, 17, 22, 0.17)',
        borderColor: hovered ? 'rgba(100, 116, 139, 0.72)' : 'rgba(148, 163, 184, 0.18)',
        transition: 'all 0.2s ease',
        pointerEvents: hovered ? 'auto' : 'none',
        textShadow: '0 1px 3px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.72)',
      }}
      className={`absolute left-2.5 bottom-2.5 z-[18] w-[320px] max-w-[52vw] h-[142px] rounded-lg border flex flex-col overflow-hidden ${
        hovered ? 'shadow-2xl backdrop-blur-[3px]' : 'shadow-none'
      }`}
    >
      <div
        style={{
          backgroundColor: hovered ? 'rgba(24, 30, 39, 0.92)' : 'rgba(15, 20, 26, 0.22)',
          borderColor: hovered ? 'rgba(71, 85, 105, 0.65)' : 'rgba(148, 163, 184, 0.12)',
          transition: 'all 0.2s ease',
        }}
        className="flex items-center justify-between gap-2 px-2.5 py-1 border-b text-[10px] font-semibold text-slate-200 shrink-0"
      >
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="w-3 h-3 text-amber-300" />
          Log combattimento
        </span>
        {statusHint && (
          <span className="text-[9.5px] text-slate-300/90 truncate tabular-nums">
            {statusHint}
          </span>
        )}
      </div>

      <div
        className={`flex-1 overflow-y-auto px-2 py-1.5 flex flex-col gap-1 text-[11px] leading-snug ${
          hovered ? 'select-text' : 'select-none'
        }`}
      >
        {recentLogs.map((entry) => (
          <div key={entry.id} className="flex items-start gap-1.5">
            <ChatIcon icon={inferLogIcon(entry)} />
            <div className="min-w-0 flex-1 break-words">
              {typeof entry.round === 'number' && (
                <span className="text-[9.5px] text-slate-400 font-mono mr-1 tabular-nums">
                  [R{entry.round}]
                </span>
              )}
              {entry.segments && entry.segments.length > 0 ? (
                entry.segments.map((seg, si) => (
                  <span key={si} className={segmentClass(seg)}>
                    {seg.text}
                  </span>
                ))
              ) : (
                <span className="text-slate-100">
                  {entry.title ? <strong className="text-amber-200 mr-1">{entry.title}:</strong> : null}
                  {entry.body}
                </span>
              )}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
}
