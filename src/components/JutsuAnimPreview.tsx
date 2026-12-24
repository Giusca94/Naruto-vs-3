import { useEffect, useMemo, useState } from 'react';
import { inferJutsuVfx } from '../game/combatEngine';
import { formatAreaLabel, getJutsuAreaSpec, getJutsuStats } from '../game/jutsus';
import { getEffectiveStats } from '../game/rules';
import type { CombatVfx, Enemy, JutsuDef, Player, SpritePose, VfxKind } from '../game/types';
import { CombatVfxLayer } from './CombatVfxLayer';
import { EnemyIsoSprite, PlayerIsoSprite } from './IsoSprite';
import { WaterBulletVfxLayer } from './WaterBulletVfx';
import { WaterJutsuVfxLayer } from './WaterJutsuVfx';
import { WindJutsuVfxLayer } from './WindJutsuVfx';
import { IceJutsuVfxLayer } from './IceJutsuVfx';
import { FireJutsuVfxLayer } from './FireJutsuVfx';
import { EarthJutsuVfxLayer } from './EarthJutsuVfx';
import { LavaJutsuVfxLayer } from './LavaJutsuVfx';
import { GenjutsuVfxLayer } from './GenjutsuVfx';

interface JutsuAnimPreviewProps {
  player: Player;
  jutsu: JutsuDef;
  compact?: boolean;
}

const PREVIEW_W = 320;
const PREVIEW_H = 162;

const PREVIEW_DUMMY: Enemy = {
  id: 'preview_dummy',
  name: 'Sagoma',
  role: 'Taijutser',
  level: 1,
  element: 'Terra',
  gx: 1,
  gy: 0,
  spawnPos: { x: 1, y: 0 },
  lastPath: [],
  hp: 100,
  maxHp: 100,
  chakra: 50,
  maxChakra: 50,
  cos: 5,
  mnd: 5,
  tai: 5,
  nin: 5,
  gen: 5,
  agi: 5,
  armor: { name: 'Allenamento', defBonus: 0, speedBonus: 0 },
  weapon: null,
  jutsus: [],
  cooldowns: {},
  kunaiAmmo: 0,
  speed: 6,
  physDefPct: 10,
  resists: { Fuoco: 10, Acqua: 10, Terra: 10, Fulmine: 10, Vento: 10 },
  critPct: 10,
  initiative: 20,
  mentalRes: 10,
  tackle: 5,
  dodge: 5,
  atk: 5,
};

function getLoopTiming(kind: VfxKind, isUtility: boolean): { cycleMs: number; hurtAtMs: number } {
  if (isUtility) return { cycleMs: 1850, hurtAtMs: 0 };
  switch (kind) {
    case 'water_dragon':
      return { cycleMs: 2150, hurtAtMs: 880 };
    case 'water_wave':
      return { cycleMs: 2050, hurtAtMs: 720 };
    case 'water_bullet':
      return { cycleMs: 2050, hurtAtMs: 800 };
    case 'water_prison':
      return { cycleMs: 2140, hurtAtMs: 800 };
    case 'water_mist':
      return { cycleMs: 2140, hurtAtMs: 0 };
    case 'water_wall':
      return { cycleMs: 2080, hurtAtMs: 0 };
    case 'rasenshuriken':
      return { cycleMs: 2250, hurtAtMs: 880 };
    case 'wind_vortex':
      return { cycleMs: 2080, hurtAtMs: 760 };
    case 'wind_blade':
      return { cycleMs: 2060, hurtAtMs: 840 };
    case 'wind_gust':
      return { cycleMs: 2000, hurtAtMs: 820 };
    case 'wind_veil':
      return { cycleMs: 2080, hurtAtMs: 0 };
    case 'ice_mirrors':
      return { cycleMs: 2200, hurtAtMs: 820 };
    case 'ice_needles':
      return { cycleMs: 2100, hurtAtMs: 820 };
    case 'fire_dragon':
      return { cycleMs: 2120, hurtAtMs: 880 };
    case 'fire_annihilation':
      return { cycleMs: 2060, hurtAtMs: 720 };
    case 'fire_phoenix':
      return { cycleMs: 2050, hurtAtMs: 840 };
    case 'fire_ball':
      return { cycleMs: 2050, hurtAtMs: 820 };
    case 'fire_ash':
      return { cycleMs: 2140, hurtAtMs: 0 };
    case 'earth_pillars':
      return { cycleMs: 2180, hurtAtMs: 820 };
    case 'earth_golem':
      return { cycleMs: 2120, hurtAtMs: 860 };
    case 'earth_headhunter':
      return { cycleMs: 2000, hurtAtMs: 360 };
    case 'earth_swamp':
      return { cycleMs: 2140, hurtAtMs: 0 };
    case 'earth_wall':
      return { cycleMs: 2080, hurtAtMs: 0 };
    case 'lava_torrent':
      return { cycleMs: 2160, hurtAtMs: 860 };
    case 'gen_darkness':
      return { cycleMs: 2300, hurtAtMs: 860 };
    case 'gen_nirvana':
      return { cycleMs: 2220, hurtAtMs: 860 };
    case 'gen_kokohi':
      return { cycleMs: 2100, hurtAtMs: 780 };
    case 'gen_jubaku':
      return { cycleMs: 2300, hurtAtMs: 860 };
    case 'gen_kai':
      return { cycleMs: 1960, hurtAtMs: 0 };
    case 'heal':
    case 'buff':
      return { cycleMs: 1650, hurtAtMs: 0 };
    default:
      return { cycleMs: 1550, hurtAtMs: 260 };
  }
}

export function JutsuAnimPreview({ player, jutsu, compact = false }: JutsuAnimPreviewProps) {
  const [cycle, setCycle] = useState(0);
  const [dummyHurt, setDummyHurt] = useState(false);

  const vfxKind = useMemo(() => inferJutsuVfx(jutsu, player.element), [jutsu, player.element]);
  const isUtility = Boolean(jutsu.utility);
  const isSelfOnly =
    isUtility || jutsu.category === 'heal' || jutsu.category === 'buff' || jutsu.category === 'toggle';
  const isReaction = jutsu.category === 'reaction' || vfxKind === 'water_wall' || vfxKind === 'earth_wall';
  const isMist = vfxKind === 'water_mist';
  const isTai = vfxKind === 'tai' || vfxKind === 'slash';

  const { cycleMs, hurtAtMs } = useMemo(
    () => getLoopTiming(vfxKind, isUtility),
    [vfxKind, isUtility]
  );

  useEffect(() => {
    setCycle((c) => c + 1);
    setDummyHurt(false);
    let hurtTimer: number | null = null;

    const scheduleHurt = () => {
      if (hurtTimer) window.clearTimeout(hurtTimer);
      setDummyHurt(false);
      if (hurtAtMs > 0 && !isSelfOnly && !isReaction) {
        hurtTimer = window.setTimeout(() => {
          setDummyHurt(true);
        }, hurtAtMs);
      }
    };

    scheduleHurt();
    const interval = window.setInterval(() => {
      setCycle((c) => c + 1);
      scheduleHurt();
    }, cycleMs);

    return () => {
      window.clearInterval(interval);
      if (hurtTimer) window.clearTimeout(hurtTimer);
    };
  }, [jutsu.id, cycleMs, hurtAtMs, isSelfOnly, isReaction]);

  // Simple 1D preview coordinate mapping:
  // gx=0 is caster (left, or centered for self-only buffs/heals), gx=1 is target (right)
  const isoX = (gx: number) => {
    if (isSelfOnly && !isReaction && !isMist) return 160;
    if (gx === 0) return 86;
    if (gx === 2) return 160; // Center mist tile
    return 234;
  };
  const isoY = () => 126;

  const vfxItems: CombatVfx[] = useMemo(() => {
    const idBase = `${jutsu.id}-${cycle}`;
    if (isUtility) {
      return [
        {
          id: `${idBase}-u`,
          kind: vfxKind === 'smoke' ? 'smoke' : 'buff',
          from: { x: 0, y: 0 },
          to: { x: 0, y: 0 },
        },
      ];
    }
    if (isReaction) {
      const fxList: CombatVfx[] = [
        {
          id: `${idBase}-react`,
          kind: vfxKind,
          from: { x: 0, y: 0 },
          to: { x: 0, y: 0 },
          facingFrom: { x: 1, y: 0 },
        },
      ];
      // Show incoming kunai blocked by the defensive wall / substitution
      fxList.push({
        id: `${idBase}-in`,
        kind: 'kunai',
        from: { x: 1, y: 0 },
        to: { x: 0, y: 0 },
      });
      return fxList;
    }
    if (isMist) {
      return [
        {
          id: `${idBase}-mist`,
          kind: 'water_mist',
          from: { x: 0, y: 0 },
          to: { x: 2, y: 0 },
        },
      ];
    }
    if (isSelfOnly) {
      return [
        {
          id: `${idBase}-self`,
          kind: vfxKind,
          from: { x: 0, y: 0 },
          to: { x: 0, y: 0 },
        },
      ];
    }
    return [
      {
        id: `${idBase}-atk`,
        kind: vfxKind,
        from: { x: 0, y: 0 },
        to: { x: 1, y: 0 },
      },
    ];
  }, [jutsu.id, cycle, vfxKind, isUtility, isReaction, isMist, isSelfOnly]);

  const playerPose: SpritePose = isUtility
    ? 'walk'
    : isTai
    ? 'attack'
    : isReaction
    ? 'cast'
    : 'cast';

  const computedStats = useMemo(
    () => getJutsuStats(jutsu, getEffectiveStats(player), player.jutsuLevels),
    [jutsu, player]
  );

  const areaSpec = useMemo(() => getJutsuAreaSpec(jutsu), [jutsu]);
  const areaText = areaSpec
    ? formatAreaLabel(areaSpec)
    : isReaction
    ? 'Barriera frontale'
    : isSelfOnly
    ? 'Personale'
    : 'Singolo';

  const durationText =
    jutsu.duration && jutsu.duration > 0
      ? `Durata: ${computedStats.finalDuration} ${computedStats.finalDuration === 1 ? 'turno' : 'turni'}`
      : isUtility
      ? 'Fuori combattimento'
      : 'Istantaneo';

  const pct = (x: number, y: number) => ({
    left: `${(x / PREVIEW_W) * 100}%`,
    top: `${(y / PREVIEW_H) * 100}%`,
  });

  // Subtle decorative isometric diamond tiles for grounded depth
  const tiles = [
    { cx: 86, cy: 126 },
    { cx: 160, cy: 126 },
    { cx: 234, cy: 126 },
    { cx: 123, cy: 106 },
    { cx: 197, cy: 106 },
    { cx: 123, cy: 146 },
    { cx: 197, cy: 146 },
  ];

  return (
    <div
      className={`rounded-lg overflow-hidden border border-[#b8986b] bg-[#1e1a16] shadow-xl ${
        compact ? 'w-full' : 'w-[300px]'
      }`}
    >
      {/* Top strip */}
      <div className="px-2.5 py-1 bg-[#2c2219] border-b border-[#5a4531] flex items-center justify-between gap-2 text-[10px]">
        <span className="font-bold text-amber-200 truncate">{jutsu.name}</span>
        <span className="text-sky-200/90 font-semibold whitespace-nowrap shrink-0">
          {durationText}
        </span>
      </div>

      {/* Mini Isometric Stage */}
      <div
        className={`relative w-full overflow-hidden bg-gradient-to-b from-[#2f2922] via-[#27221c] to-[#1a1612] ${
          compact ? 'aspect-[2.1/1]' : 'aspect-[320/162]'
        }`}
      >
        {/* Subtle grid floor diamonds */}
        <svg
          viewBox={`0 0 ${PREVIEW_W} ${PREVIEW_H}`}
          className="absolute inset-0 w-full h-full z-[1] pointer-events-none"
          preserveAspectRatio="xMidYMid meet"
        >
          {tiles.map((t, i) => (
            <polygon
              key={i}
              points={`${t.cx},${t.cy - 18} ${t.cx + 36},${t.cy} ${t.cx},${t.cy + 18} ${t.cx - 36},${t.cy}`}
              fill={i < 3 ? 'rgba(134,112,82,0.22)' : 'rgba(104,88,66,0.12)'}
              stroke="rgba(218,189,144,0.28)"
              strokeWidth="1"
            />
          ))}
        </svg>

        {/* Character sprites using the ACTUAL player PaperDoll */}
        <div key={`actors-${jutsu.id}-${cycle}`} className="absolute inset-0 z-[3] pointer-events-none">
          <div
            style={{
              position: 'absolute',
              ...pct(isoX(0), isoY()),
            }}
          >
            <div className="-translate-x-1/2 -translate-y-[90%]">
              <PlayerIsoSprite
                player={player}
                pose={playerPose}
                facing="right"
                hideName
                sizeClass={compact ? 'w-[48px] h-[64px]' : 'w-[56px] h-[74px]'}
              />
            </div>
          </div>

          {(!isSelfOnly || isReaction || isMist) && (
            <div
              style={{
                position: 'absolute',
                ...pct(isoX(1), isoY()),
              }}
            >
              <div className="-translate-x-1/2 -translate-y-[90%] scale-[0.92] origin-bottom">
                <EnemyIsoSprite
                  enemy={PREVIEW_DUMMY}
                  selected={false}
                  statuses={[]}
                  pose={dummyHurt ? 'hurt' : isReaction ? 'attack' : 'idle'}
                  facing="left"
                />
              </div>
            </div>
          )}
        </div>

        {/* SVG fallback VFX */}
        <svg
          key={`svg-${jutsu.id}-${cycle}`}
          viewBox={`0 0 ${PREVIEW_W} ${PREVIEW_H}`}
          className="absolute inset-0 w-full h-full z-[5] pointer-events-none"
          preserveAspectRatio="xMidYMid meet"
        >
          <CombatVfxLayer items={vfxItems} isoX={isoX} isoY={isoY} />
        </svg>

        {/* Water Bullet sprite-sheet VFX */}
        <div key={`wb-${jutsu.id}-${cycle}`}>
          <WaterBulletVfxLayer
            items={vfxItems}
            isoX={isoX}
            isoY={isoY}
            viewW={PREVIEW_W}
            viewH={PREVIEW_H}
            mini
          />
        </div>

        {/* 5x4 Water Jutsu sprite-sheet VFX */}
        <div key={`wj-${jutsu.id}-${cycle}`}>
          <WaterJutsuVfxLayer
            items={vfxItems}
            isoX={isoX}
            isoY={isoY}
            viewW={PREVIEW_W}
            viewH={PREVIEW_H}
            mini
          />
        </div>

        {/* 5x4 Wind Jutsu sprite-sheet VFX */}
        <div key={`wd-${jutsu.id}-${cycle}`}>
          <WindJutsuVfxLayer
            items={vfxItems}
            isoX={isoX}
            isoY={isoY}
            viewW={PREVIEW_W}
            viewH={PREVIEW_H}
            mini
          />
        </div>

        {/* 2x4 Ice Jutsu sprite-sheet VFX */}
        <div key={`ic-${jutsu.id}-${cycle}`}>
          <IceJutsuVfxLayer
            items={vfxItems}
            isoX={isoX}
            isoY={isoY}
            viewW={PREVIEW_W}
            viewH={PREVIEW_H}
            mini
          />
        </div>

        {/* 5x4 Fire Jutsu sprite-sheet VFX */}
        <div key={`fr-${jutsu.id}-${cycle}`}>
          <FireJutsuVfxLayer
            items={vfxItems}
            isoX={isoX}
            isoY={isoY}
            viewW={PREVIEW_W}
            viewH={PREVIEW_H}
            mini
          />
        </div>

        {/* 5x4 Earth Jutsu sprite-sheet VFX */}
        <div key={`er-${jutsu.id}-${cycle}`}>
          <EarthJutsuVfxLayer
            items={vfxItems}
            isoX={isoX}
            isoY={isoY}
            viewW={PREVIEW_W}
            viewH={PREVIEW_H}
            mini
          />
        </div>

        {/* 1x4 Lava Jutsu sprite-sheet VFX */}
        <div key={`lv-${jutsu.id}-${cycle}`}>
          <LavaJutsuVfxLayer
            items={vfxItems}
            isoX={isoX}
            isoY={isoY}
            viewW={PREVIEW_W}
            viewH={PREVIEW_H}
            mini
          />
        </div>

        {/* 5x4 Genjutsu sprite-sheet VFX */}
        <div key={`gn-${jutsu.id}-${cycle}`}>
          <GenjutsuVfxLayer
            items={vfxItems}
            isoX={isoX}
            isoY={isoY}
            viewW={PREVIEW_W}
            viewH={PREVIEW_H}
            mini
          />
        </div>
      </div>

      {/* Subtle footer caption */}
      <div className="px-2.5 py-1 bg-[#18130f] border-t border-[#3b2f24] flex items-center justify-between text-[9.5px] text-stone-300">
        <span>Scala compatta · 4 fasi</span>
        <span className="text-amber-200/90 font-semibold">{areaText}</span>
      </div>
    </div>
  );
}
