import { useEffect, useRef } from 'react';
import { ArrowLeft, Award, Swords } from 'lucide-react';
import { MISSION_RANK_RULES } from '../game/missions';
import { RANK_ORDER, getNextExamKey } from '../game/rules';
import type { CombatState, CombatVfx, FloatingText, GridPos, Player, SpritePose } from '../game/types';
import { CombatHud } from './CombatHud';
import { TacticalArena } from './TacticalArena';

interface MissionHubProps {
  player: Player;
  combat: CombatState;
  activeTurnId: string;
  selectedTargetId: string | null;
  selectedActionId: string | null;
  tacticalMode: boolean;
  isAnimating: boolean;
  playerRenderPos: GridPos;
  playerPose: SpritePose;
  playerFacing: 'left' | 'right';
  enemyRenderPos: Record<string, GridPos>;
  enemyPoses: Record<string, SpritePose>;
  enemyFacings: Record<string, 'left' | 'right'>;
  activeVfx: CombatVfx[];
  popups: FloatingText[];
  onBack: () => void;
  onStartMission: (rankKey: string) => void;
  onReturnToVillage: () => void;
  onToggleTacticalMode: () => void;
  onSelectAction: (actionId: string | null) => void;
  onMoveCell: (x: number, y: number) => void;
  onCastAtCell: (x: number, y: number) => void;
  onCancelTargeting: () => void;
  onDash: () => void;
  onSelectEnemy: (id: string) => void;
  onUseBonus: (id: string) => void;
  onUseItem: (id: string) => void;
  onEndTurn: () => void;
  onChooseReaction: (id: string) => void;
  onStageStep: (opts: { topic?: 'ask' | 'persuade' | 'threaten'; actionText?: string; utilityJutsuId?: string }) => void;
}

export function MissionHub(props: MissionHubProps) {
  const { player, combat } = props;
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [combat.logs.length]);

  const inMission = combat.active || combat.logs.length > 0;
  const examKey = getNextExamKey(player);

  if (!inMission) {
    return (
      <section className="parchment-panel rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#bfa47a] pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#2b1c12]">Cancelli e Bacheca Missioni</h2>
            <p className="text-xs text-[#694d34]">
              Arena tattica 20×14 con sprite isometrici animati, effetti visivi e turno libero stile Dofus.
            </p>
          </div>
          <button
            type="button"
            onClick={props.onBack}
            className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#3f3124] hover:bg-[#52402f] text-amber-100 text-xs font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Torna alla Mappa
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(['D', 'C', 'B', 'A', 'S'] as const).map((rKey) => {
            const rule = MISSION_RANK_RULES[rKey];
            const locked =
              RANK_ORDER[player.rank] < RANK_ORDER[rule.reqRank] || player.level < rule.minLvl;
            return (
              <button
                key={rKey}
                type="button"
                disabled={locked}
                onClick={() => props.onStartMission(rKey)}
                className="text-left rounded-xl p-4 bg-[#fbf4e4] hover:bg-[#f2e5c8] disabled:opacity-45 border border-[#bfa47a] hover:border-[#8c2d19] transition cursor-pointer disabled:cursor-not-allowed flex flex-col gap-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg font-bold text-[#8c2d19]">Grado {rKey}</span>
                  <Swords className="w-4 h-4 text-[#6d5339]" />
                </div>
                <span className="text-xs font-semibold text-[#3f2c1b] tabular-nums">{rule.label}</span>
                <span className="text-[11px] text-[#6d5339]">
                  {locked ? `Richiede ${rule.reqRank} Lv.${rule.minLvl}` : 'Pronto per la partenza'}
                </span>
              </button>
            );
          })}

          {examKey && MISSION_RANK_RULES[examKey] && (
            <button
              type="button"
              onClick={() => props.onStartMission(examKey)}
              className="text-left rounded-xl p-4 bg-[#8c2d19] hover:bg-[#a6361f] border-2 border-[#fde047] text-[#fff6e5] transition cursor-pointer flex flex-col gap-1 shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-bold text-amber-200">Esame di Promozione</span>
                <Award className="w-5 h-5 text-amber-200" />
              </div>
              <span className="text-xs font-semibold">{MISSION_RANK_RULES[examKey].label}</span>
              <span className="text-[11px] text-amber-100/90">Supera la prova per salire di grado (+1 pt stat).</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 w-full">
      {/* Top mission status bar */}
      <div className="wood-panel rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="font-display text-lg font-bold text-[#f6ebd3] truncate">
              {combat.missionData?.title}
            </h2>
            {combat.phase === 'combat' && (
              <span className="text-xs font-bold text-amber-300 tabular-nums">Round {combat.round}</span>
            )}
            {combat.phase === 'victory' && (
              <span className="text-xs font-bold text-emerald-300">Missione Completata</span>
            )}
            {combat.phase === 'failed' && (
              <span className="text-xs font-bold text-red-300">Missione Fallita</span>
            )}
          </div>
        </div>

        {!combat.active && (
          <button
            type="button"
            onClick={props.onReturnToVillage}
            className="whitespace-nowrap shrink-0 px-4 py-2 rounded-lg bg-[#8c2d19] hover:bg-[#a6361f] text-[#fff6e5] text-sm font-bold cursor-pointer"
          >
            Torna al Villaggio
          </button>
        )}
      </div>

      {/* Main layout: full-width arena + Dofus bottom bar in combat; parchment diary in stage/victory/failed */}
      <div className="grid grid-cols-1 gap-3 items-start">
        <div className="flex flex-col gap-3 min-w-0">
          {combat.phase === 'combat' && (
            <TacticalArena
              player={player}
              combat={combat}
              activeTurnId={props.activeTurnId}
              selectedTargetId={props.selectedTargetId}
              selectedActionId={props.selectedActionId}
              tacticalMode={props.tacticalMode}
              isAnimating={props.isAnimating}
              playerRenderPos={props.playerRenderPos}
              playerPose={props.playerPose}
              playerFacing={props.playerFacing}
              enemyRenderPos={props.enemyRenderPos}
              enemyPoses={props.enemyPoses}
              enemyFacings={props.enemyFacings}
              activeVfx={props.activeVfx}
              popups={props.popups}
              onToggleTacticalMode={props.onToggleTacticalMode}
              onMoveCell={props.onMoveCell}
              onCastAtCell={props.onCastAtCell}
              onCancelTargeting={props.onCancelTargeting}
              onSelectEnemy={props.onSelectEnemy}
            />
          )}

          <CombatHud
            player={player}
            combat={combat}
            activeTurnId={props.activeTurnId}
            selectedTargetId={props.selectedTargetId}
            selectedActionId={props.selectedActionId}
            isAnimating={props.isAnimating}
            onSelectAction={props.onSelectAction}
            onSelectEnemy={props.onSelectEnemy}
            onUseBonus={props.onUseBonus}
            onUseItem={props.onUseItem}
            onDash={props.onDash}
            onEndTurn={props.onEndTurn}
            onChooseReaction={props.onChooseReaction}
            onStageStep={props.onStageStep}
          />
        </div>

        {/* Parchment Narrative Log (shown outside tactical combat; in combat it lives in the Dofus bottom chat) */}
        {combat.phase !== 'combat' && (
          <aside className="parchment-panel rounded-xl p-3.5 flex flex-col gap-2 max-h-[420px]">
            <h3 className="font-display text-sm font-bold text-[#3b2818] border-b border-[#bfa47a] pb-1.5">
              Diario di Missione
            </h3>
            <div className="overflow-y-auto flex flex-col gap-2 pr-1 text-xs leading-relaxed">
              {combat.logs.map((entry) => {
                const tone =
                  entry.kind === 'victory'
                    ? 'bg-emerald-100 border-emerald-500 text-emerald-950'
                    : entry.kind === 'defeat'
                    ? 'bg-red-100 border-red-500 text-red-950'
                    : entry.kind === 'enemy'
                    ? 'bg-[#f4dfd9] border-[#c47a6c] text-[#3a1612]'
                    : entry.kind === 'dialogue'
                    ? 'bg-[#efe5cc] border-[#a58652] text-[#2f2114] italic'
                    : entry.kind === 'player'
                    ? 'bg-[#e6eef5] border-[#6b90b3] text-[#172838]'
                    : 'bg-[#f8f0df] border-[#c9b28b] text-[#2d2116]';

                return (
                  <div key={entry.id} className={`rounded-md border px-2.5 py-2 whitespace-pre-line ${tone}`}>
                    {entry.title && <strong className="block mb-0.5 not-italic">{entry.title}</strong>}
                    <span>{entry.body}</span>
                  </div>
                );
              })}
              <div ref={logEndRef} />
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
