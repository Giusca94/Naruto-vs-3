/**
 * Shared frame alignment helpers for sprite-sheet VFX so sequential same-spot
 * metamorphosis frames (e.g. Prigione dell'Albero roots -> bare -> bloom -> wither,
 * walls, prisons, mirrors, swamp, pillars) sit pixel-locked on the exact same anchor
 * instead of jumping sideways when cropped individually.
 */

export function alignRowCanvasesToSharedBox(
  canvases: HTMLCanvasElement[],
  align: 'bottom-center' | 'center' = 'bottom-center',
  pad = 4
): string[] {
  const metas = canvases.map((fc) => {
    const w = fc.width;
    const h = fc.height;
    const ctx = fc.getContext('2d');
    if (!ctx) return { fc, minX: 0, minY: 0, maxX: w - 1, maxY: h - 1, anchorX: w / 2, anchorY: h - 1 };
    const d = ctx.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 18) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) {
      return { fc, minX: 0, minY: 0, maxX: w - 1, maxY: h - 1, anchorX: w / 2, anchorY: h / 2 };
    }

    // Horizontal anchor: ink centroid of the lower 40% for grounded sprites so roots/bases lock cleanly
    let anchorX = (minX + maxX) / 2;
    if (align === 'bottom-center') {
      const bandTop = Math.floor(minY + (maxY - minY) * 0.6);
      let sumX = 0;
      let count = 0;
      for (let y = bandTop; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (d[(y * w + x) * 4 + 3] > 32) {
            sumX += x;
            count++;
          }
        }
      }
      if (count > 20) anchorX = sumX / count;
    }

    const anchorY = align === 'bottom-center' ? maxY : (minY + maxY) / 2;
    return { fc, minX, minY, maxX, maxY, anchorX, anchorY };
  });

  let maxLeft = 0;
  let maxRight = 0;
  let maxUp = 0;
  let maxDown = 0;

  for (const m of metas) {
    maxLeft = Math.max(maxLeft, m.anchorX - m.minX);
    maxRight = Math.max(maxRight, m.maxX - m.anchorX);
    maxUp = Math.max(maxUp, m.anchorY - m.minY);
    maxDown = Math.max(maxDown, m.maxY - m.anchorY);
  }

  // Symmetrize horizontal extents so CSS translate(-50%, ...) centers exactly on anchorX!
  const halfW = Math.ceil(Math.max(maxLeft, maxRight)) + pad;
  const outW = Math.max(2, halfW * 2);
  const outH = Math.max(2, Math.ceil(maxUp + maxDown) + pad * 2);
  const targetAnchorY = Math.ceil(maxUp) + pad;

  return metas.map((m) => {
    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const oCtx = out.getContext('2d');
    if (!oCtx) return m.fc.toDataURL('image/png');
    const sw = Math.max(1, m.maxX - m.minX + 1);
    const sh = Math.max(1, m.maxY - m.minY + 1);
    const dx = Math.round(halfW - (m.anchorX - m.minX));
    const dy = Math.round(targetAnchorY - (m.anchorY - m.minY));
    oCtx.drawImage(m.fc, m.minX, m.minY, sw, sh, dx, dy, sw, sh);
    return out.toDataURL('image/png');
  });
}

/**
 * Generates compact flanking offsets around a primary AoE screen point so we can
 * duplicate smaller sprites instead of stretching a single sprite huge.
 */
export function getCompactClusterOffsets(
  count: number,
  spreadX: number,
  spreadY: number
): Array<{ ox: number; oy: number; scale: number }> {
  if (count <= 1) return [{ ox: 0, oy: 0, scale: 1 }];
  if (count === 2) {
    return [
      { ox: -spreadX * 0.5, oy: -spreadY * 0.2, scale: 0.9 },
      { ox: spreadX * 0.5, oy: spreadY * 0.25, scale: 0.86 },
    ];
  }
  return [
    { ox: 0, oy: -spreadY * 0.15, scale: 1 },
    { ox: -spreadX, oy: spreadY * 0.35, scale: 0.82 },
    { ox: spreadX, oy: -spreadY * 0.3, scale: 0.8 },
  ];
}
