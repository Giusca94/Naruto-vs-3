import type { JutsuAreaSpec } from '../game/types';

interface AreaPatternSvgProps {
  spec: JutsuAreaSpec | null;
  size?: 'sm' | 'md';
  accent?: 'cyan' | 'orange';
}

/**
 * Compact stylized isometric diamond mini-grid showing exact discrete Dofus/Wakfu AoE cells.
 * White/gray diamond = launcher/center origin; cyan/orange diamonds = affected cells.
 */
export function AreaPatternSvg({
  spec,
  size = 'sm',
  accent = 'cyan',
}: AreaPatternSvgProps) {
  const shape = spec?.shape || 'SINGLE';
  const r = spec?.radiusCells ?? 0;
  const minR = spec?.minRadiusCells ?? r;
  const anchor = spec?.anchor || 'target';

  type CellKind = 'origin' | 'hit' | 'both' | 'empty';
  const cellMap = new Map<string, CellKind>();
  const setCell = (x: number, y: number, k: CellKind) => {
    const key = `${x},${y}`;
    const prev = cellMap.get(key);
    if ((prev === 'origin' && k === 'hit') || (prev === 'hit' && k === 'origin')) {
      cellMap.set(key, 'both');
    } else if (!prev || k === 'both' || k === 'origin') {
      cellMap.set(key, k);
    }
  };

  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;

  if (shape === 'SINGLE') {
    setCell(0, 0, 'both');
  } else if (shape === 'LINEA') {
    const len = Math.max(1, Math.min(4, r));
    setCell(0, 0, anchor === 'origin' ? 'origin' : 'both');
    for (let i = 1; i <= (anchor === 'origin' ? len : len - 1); i++) {
      setCell(i, 0, 'hit');
    }
  } else if (shape === 'LINEA_PERP') {
    const half = Math.max(1, Math.min(2, r));
    setCell(0, 0, 'both');
    for (let k = -half; k <= half; k++) {
      if (k !== 0) setCell(0, k, 'hit');
    }
  } else if (shape === 'CROCE') {
    const arm = Math.max(1, Math.min(2, r));
    setCell(0, 0, 'both');
    for (let i = 1; i <= arm; i++) {
      setCell(i, 0, 'hit');
      setCell(-i, 0, 'hit');
      setCell(0, i, 'hit');
      setCell(0, -i, 'hit');
    }
  } else if (shape === 'ROMBO') {
    const rad = Math.max(1, Math.min(3, r));
    for (let x = -rad; x <= rad; x++) {
      for (let y = -rad; y <= rad; y++) {
        if (Math.abs(x) + Math.abs(y) <= rad) {
          setCell(x, y, x === 0 && y === 0 ? 'both' : 'hit');
        }
      }
    }
  } else if (shape === 'ANELLO') {
    const outer = Math.max(1, Math.min(2, r));
    const inner = Math.max(1, Math.min(outer, minR));
    setCell(0, 0, 'origin');
    for (let x = -outer; x <= outer; x++) {
      for (let y = -outer; y <= outer; y++) {
        const d = Math.abs(x) + Math.abs(y);
        if (d >= inner && d <= outer) {
          setCell(x, y, 'hit');
        }
      }
    }
  } else if (shape === 'CONO_GRADINI') {
    const steps = Math.max(2, Math.min(3, r));
    setCell(0, 0, 'origin');
    for (let s = 0; s < steps; s++) {
      const dist = s + 1;
      for (let w = -s; w <= s; w++) {
        setCell(dist, w, 'hit');
      }
    }
  }

  cellMap.forEach((_, key) => {
    const [sx, sy] = key.split(',').map(Number);
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  });

  // Add subtle grid framing around the pattern so the isometric orientation reads clearly
  const pad = shape === 'SINGLE' ? 1 : 0;
  const gMinX = minX - pad;
  const gMaxX = maxX + pad;
  const gMinY = minY - pad;
  const gMaxY = maxY + pad;

  const halfW = 10;
  const halfH = 5.6;

  const cells: Array<{ x: number; y: number; sx: number; sy: number; kind: CellKind }> = [];
  let pxMin = Infinity;
  let pxMax = -Infinity;
  let pyMin = Infinity;
  let pyMax = -Infinity;

  for (let y = gMinY; y <= gMaxY; y++) {
    for (let x = gMinX; x <= gMaxX; x++) {
      const kind = cellMap.get(`${x},${y}`) || 'empty';
      const sx = (x - y) * halfW;
      const sy = (x + y) * halfH;
      if (sx - halfW < pxMin) pxMin = sx - halfW;
      if (sx + halfW > pxMax) pxMax = sx + halfW;
      if (sy - halfH < pyMin) pyMin = sy - halfH;
      if (sy + halfH > pyMax) pyMax = sy + halfH;
      cells.push({ x, y, sx, sy, kind });
    }
  }

  const margin = 3;
  const vbX = pxMin - margin;
  const vbY = pyMin - margin;
  const vbW = Math.max(26, pxMax - pxMin + margin * 2);
  const vbH = Math.max(18, pyMax - pyMin + margin * 2);

  const hitFill = accent === 'orange' ? '#f97316' : '#38bdf8';
  const hitStroke = accent === 'orange' ? '#fed7aa' : '#bae6fd';
  const bothFill = accent === 'orange' ? '#fb923c' : '#38bdf8';

  const boxW = size === 'md' ? 68 : 48;
  const boxH = size === 'md' ? 44 : 30;

  return (
    <svg
      width={boxW}
      height={boxH}
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      className="shrink-0 block"
      aria-hidden="true"
    >
      {cells.map((c) => {
        const pts = `${c.sx},${c.sy - halfH} ${c.sx + halfW},${c.sy} ${c.sx},${c.sy + halfH} ${c.sx - halfW},${c.sy}`;
        if (c.kind === 'empty') {
          return (
            <polygon
              key={`${c.x},${c.y}`}
              points={pts}
              fill="rgba(148,163,184,0.12)"
              stroke="rgba(148,163,184,0.28)"
              strokeWidth={0.8}
            />
          );
        }
        if (c.kind === 'origin') {
          return (
            <polygon
              key={`${c.x},${c.y}`}
              points={pts}
              fill="#e2e8f0"
              stroke="#64748b"
              strokeWidth={1}
            />
          );
        }
        if (c.kind === 'both') {
          return (
            <g key={`${c.x},${c.y}`}>
              <polygon
                points={pts}
                fill={bothFill}
                stroke="#f8fafc"
                strokeWidth={1.3}
              />
              <polygon
                points={`${c.sx},${c.sy - 2.3} ${c.sx + 4},${c.sy} ${c.sx},${c.sy + 2.3} ${c.sx - 4},${c.sy}`}
                fill="#f8fafc"
                opacity={0.85}
              />
            </g>
          );
        }
        return (
          <polygon
            key={`${c.x},${c.y}`}
            points={pts}
            fill={hitFill}
            stroke={hitStroke}
            strokeWidth={0.95}
          />
        );
      })}
    </svg>
  );
}
