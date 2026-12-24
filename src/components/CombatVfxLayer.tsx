import type { CombatVfx } from '../game/types';

interface CombatVfxLayerProps {
  items: CombatVfx[];
  isoX: (gx: number, gy: number) => number;
  isoY: (gx: number, gy: number) => number;
}

function ProjectilePath({
  fx,
  x1,
  y1,
  x2,
  y2,
}: {
  fx: CombatVfx;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (dist < 18) return null;
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2 - Math.min(36, dist * 0.14);

  if (fx.kind === 'lightning') {
    const segs = 5;
    const pts: string[] = [`${x1},${y1 - 24}`];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const jitter = (i % 2 === 0 ? 1 : -1) * 10;
      pts.push(`${x1 + (x2 - x1) * t + jitter},${y1 + (y2 - y1) * t - 24 + jitter * 0.6}`);
    }
    pts.push(`${x2},${y2 - 22}`);
    return (
      <g className="vfx-flash">
        <polyline points={pts.join(' ')} fill="none" stroke="#facc15" strokeWidth="5.5" opacity="0.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={pts.join(' ')} fill="none" stroke="#fef9c3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }

  if (fx.kind === 'wire') {
    return (
      <line
        x1={x1}
        y1={y1 - 22}
        x2={x2}
        y2={y2 - 22}
        stroke="#e2e8f0"
        strokeWidth="1.8"
        strokeDasharray="6 3"
        className="vfx-flash"
      />
    );
  }

  const colorMap: Partial<Record<CombatVfx['kind'], { main: string; core: string; trail: string }>> = {
    fire: { main: '#f97316', core: '#fef08a', trail: '#dc2626' },
    water: { main: '#0ea5e9', core: '#e0f2fe', trail: '#0369a1' },
    wind: { main: '#6ee7b7', core: '#ecfdf5', trail: '#10b981' },
    earth: { main: '#b45309', core: '#fde68a', trail: '#78350f' },
    genjutsu: { main: '#c026d3', core: '#f5d0fe', trail: '#7e22ce' },
    kunai: { main: '#e2e8f0', core: '#ffffff', trail: '#94a3b8' },
    explosion: { main: '#f59e0b', core: '#fef9c3', trail: '#ef4444' },
    smoke: { main: '#94a3b8', core: '#e2e8f0', trail: '#475569' },
  };
  const c = colorMap[fx.kind];
  if (!c) return null;

  return (
    <g className="vfx-flash">
      <path
        d={`M${x1},${y1 - 22} Q${midX},${midY} ${x2},${y2 - 22}`}
        fill="none"
        stroke={c.trail}
        strokeWidth={fx.kind === 'kunai' ? 2 : 6}
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d={`M${x1},${y1 - 22} Q${midX},${midY} ${x2},${y2 - 22}`}
        fill="none"
        stroke={c.core}
        strokeWidth={fx.kind === 'kunai' ? 1.2 : 2.2}
        strokeLinecap="round"
        opacity="0.85"
      />
      <g>
        <animateMotion
          dur="0.28s"
          fill="freeze"
          path={`M${x1},${y1 - 22} Q${midX},${midY} ${x2},${y2 - 22}`}
        />
        {fx.kind === 'kunai' ? (
          <g transform={`rotate(${angle})`}>
            <polygon points="-8,-3 10,0 -8,3" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
          </g>
        ) : (
          <g>
            <circle cx="0" cy="0" r={fx.kind === 'fire' ? 10 : 8} fill={c.main} opacity="0.92" />
            <circle cx="0" cy="0" r={fx.kind === 'fire' ? 5 : 4} fill={c.core} />
          </g>
        )}
      </g>
    </g>
  );
}

function ImpactBurst({ fx, x, y }: { fx: CombatVfx; x: number; y: number }) {
  const cy = y - 22;

  if (fx.kind === 'slash' || fx.kind === 'tai') {
    return (
      <g transform={`translate(${x}, ${cy})`}>
        <path
          d="M-24 -16 Q0 -34 26 -6 Q2 -12 -24 -16 Z"
          fill={fx.kind === 'slash' ? '#f8fafc' : '#fde047'}
          stroke={fx.kind === 'slash' ? '#38bdf8' : '#f97316'}
          strokeWidth="1.6"
          className="vfx-slash-arc"
        />
        <circle cx="0" cy="0" r="18" fill="none" stroke="#fef08a" strokeWidth="2.5" className="vfx-shockwave" />
      </g>
    );
  }

  if (fx.kind === 'fire' || fx.kind === 'explosion') {
    return (
      <g transform={`translate(${x}, ${cy})`}>
        <circle cx="0" cy="0" r="24" fill="rgba(249,115,22,0.45)" stroke="#fef08a" strokeWidth="2.5" className="vfx-shockwave" />
        <g className="vfx-fade-rise">
          <path d="M-16 8 Q-12 -18 0 -24 Q12 -18 16 8 Q6 14 -6 14 Z" fill="#f97316" />
          <path d="M-9 6 Q-5 -10 0 -15 Q6 -10 9 6 Z" fill="#fef08a" />
        </g>
      </g>
    );
  }

  if (fx.kind === 'water') {
    return (
      <g transform={`translate(${x}, ${cy})`}>
        <ellipse cx="0" cy="14" rx="26" ry="12" fill="none" stroke="#38bdf8" strokeWidth="2.6" className="vfx-shockwave" />
        <g className="vfx-fade-rise">
          <circle cx="-12" cy="-6" r="5" fill="#7dd3fc" />
          <circle cx="11" cy="-8" r="4.5" fill="#38bdf8" />
          <circle cx="0" cy="-14" r="6" fill="#e0f2fe" />
        </g>
      </g>
    );
  }

  if (fx.kind === 'wind') {
    return (
      <g transform={`translate(${x}, ${cy})`}>
        <ellipse cx="0" cy="4" rx="24" ry="10" fill="none" stroke="#6ee7b7" strokeWidth="2.5" className="vfx-shockwave" />
        <path
          d="M-20 0 Q0 -16 20 0 Q0 14 -20 0 Z"
          fill="none"
          stroke="#d1fae5"
          strokeWidth="2.2"
          className="vfx-spin"
        />
      </g>
    );
  }

  if (fx.kind === 'earth') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <g className="vfx-fade-rise">
          <polygon points="-18,0 -10,-28 -2,0" fill="#78350f" stroke="#d97706" strokeWidth="1.2" />
          <polygon points="-6,2 2,-36 10,2" fill="#92400e" stroke="#fde68a" strokeWidth="1.2" />
          <polygon points="8,0 16,-24 22,0" fill="#78350f" stroke="#d97706" strokeWidth="1.2" />
        </g>
      </g>
    );
  }

  if (fx.kind === 'lightning') {
    return (
      <g transform={`translate(${x}, ${cy})`}>
        <circle cx="0" cy="0" r="22" fill="rgba(250,204,21,0.35)" stroke="#fef9c3" strokeWidth="3" className="vfx-shockwave" />
        <polyline points="-6,-42 5,-18 -4,-14 8,10" fill="none" stroke="#facc15" strokeWidth="4" className="vfx-flash" />
      </g>
    );
  }

  if (fx.kind === 'genjutsu') {
    return (
      <g transform={`translate(${x}, ${cy})`}>
        <ellipse cx="0" cy="0" rx="22" ry="12" fill="none" stroke="#d946ef" strokeWidth="2.5" className="vfx-shockwave" />
        <ellipse cx="0" cy="0" rx="14" ry="8" fill="none" stroke="#f5d0fe" strokeWidth="2" className="vfx-spin" />
      </g>
    );
  }

  if (fx.kind === 'heal' || fx.kind === 'buff') {
    const col = fx.kind === 'heal' ? '#34d399' : '#38bdf8';
    return (
      <g transform={`translate(${x}, ${y - 6})`}>
        <ellipse cx="0" cy="0" rx="24" ry="11" fill="none" stroke={col} strokeWidth="2.6" className="vfx-shockwave" />
        <g className="vfx-fade-rise">
          <rect x="-14" y="-34" width="28" height="32" rx="14" fill={col} opacity="0.28" />
          <path d="M0 -24 L2 -18 L8 -16 L2 -14 L0 -8 L-2 -14 L-8 -16 L-2 -18 Z" fill="#ffffff" />
        </g>
      </g>
    );
  }

  if (fx.kind === 'smoke') {
    return (
      <g transform={`translate(${x}, ${cy})`} className="vfx-fade-rise">
        <circle cx="-12" cy="2" r="14" fill="#cbd5e1" opacity="0.72" />
        <circle cx="10" cy="-4" r="16" fill="#94a3b8" opacity="0.68" />
        <circle cx="0" cy="-10" r="14" fill="#e2e8f0" opacity="0.72" />
      </g>
    );
  }

  if (fx.kind === 'wire') {
    return (
      <g transform={`translate(${x}, ${cy})`} className="vfx-flash">
        <ellipse cx="0" cy="-4" rx="16" ry="6" fill="none" stroke="#e2e8f0" strokeWidth="2" />
        <ellipse cx="0" cy="4" rx="16" ry="6" fill="none" stroke="#cbd5e1" strokeWidth="2" />
        <ellipse cx="0" cy="12" rx="16" ry="6" fill="none" stroke="#94a3b8" strokeWidth="2" />
      </g>
    );
  }

  return (
    <g transform={`translate(${x}, ${cy})`}>
      <circle cx="0" cy="0" r="16" fill="none" stroke="#fde047" strokeWidth="2.5" className="vfx-shockwave" />
    </g>
  );
}

const SPRITE_SHEET_VFX_KINDS = new Set<CombatVfx['kind']>([
  'fire_ball',
  'fire_phoenix',
  'fire_ash',
  'fire_dragon',
  'fire_annihilation',
  'water_bullet',
  'water_mist',
  'water_wall',
  'water_prison',
  'water_dragon',
  'water_wave',
  'wind_gust',
  'wind_veil',
  'wind_blade',
  'wind_vortex',
  'rasenshuriken',
  'ice_needles',
  'ice_mirrors',
  'earth_wall',
  'earth_headhunter',
  'earth_swamp',
  'earth_golem',
  'earth_pillars',
  'lava_torrent',
  'gen_kai',
  'gen_kokohi',
  'gen_jubaku',
  'gen_nirvana',
  'gen_darkness',
]);

export function CombatVfxLayer({ items, isoX, isoY }: CombatVfxLayerProps) {
  const svgItems = items.filter((fx) => !SPRITE_SHEET_VFX_KINDS.has(fx.kind));
  if (svgItems.length === 0) return null;
  return (
    <g className="pointer-events-none">
      {svgItems.map((fx) => {
        const x1 = isoX(fx.from.x, fx.from.y);
        const y1 = isoY(fx.from.x, fx.from.y);
        const x2 = isoX(fx.to.x, fx.to.y);
        const y2 = isoY(fx.to.x, fx.to.y);
        return (
          <g key={fx.id}>
            <ProjectilePath fx={fx} x1={x1} y1={y1} x2={x2} y2={y2} />
            <ImpactBurst fx={fx} x={x2} y={y2} />
          </g>
        );
      })}
    </g>
  );
}
