import { useEffect, useRef, useState } from 'react';
import {
  AVATAR_CANVAS_H,
  AVATAR_CANVAS_W,
  renderModularAvatarToCanvas,
  type IsoDir,
} from '../game/avatarPipeline';
import type { PlayerLook } from '../game/types';

interface PaperDollProps {
  look: PlayerLook;
  village: string;
  dir?: IsoDir;
  objectPosition?: 'top' | 'bottom' | 'center';
  className?: string;
  aura?: boolean;
  idleBob?: boolean;
  preferLiveCanvas?: boolean;
}

export function PaperDoll({
  look,
  village,
  dir = 0,
  objectPosition = 'bottom',
  className = '',
  aura = false,
  idleBob = false,
  preferLiveCanvas = false,
}: PaperDollProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(false);
  const [failed, setFailed] = useState(false);

  const bakedUrl = !preferLiveCanvas ? look.bakedSprites?.idle?.[dir] : undefined;

  useEffect(() => {
    if (bakedUrl) return;
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRendering(true);
    setFailed(false);

    renderModularAvatarToCanvas(canvas, look, village, dir)
      .then(() => {
        if (!cancelled) setRendering(false);
      })
      .catch(() => {
        if (!cancelled) {
          setRendering(false);
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    bakedUrl,
    dir,
    village,
    look.gender,
    look.hairStyle,
    look.hairColor,
    look.outfitStyle,
    look.skinColor,
    look.eyeColor,
    look.outfitPrimaryColor,
    look.outfitSecondaryColor,
    look.headbandColor,
    look.tunicColor,
    look.pantsColor,
    look.beltColor,
    look.shoesColor,
  ]);

  const posClass =
    objectPosition === 'top'
      ? 'object-top'
      : objectPosition === 'center'
      ? 'object-center'
      : 'object-bottom';

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center select-none pointer-events-none ${
        aura ? 'drop-shadow-[0_0_10px_rgba(239,68,68,0.85)]' : ''
      } ${className}`}
    >
      {bakedUrl ? (
        <img
          src={bakedUrl}
          alt="Avatar Shinobi"
          draggable={false}
          className={`w-full h-full object-contain ${posClass} ${
            idleBob ? 'sprite-idle-breathe' : ''
          }`}
        />
      ) : (
        <canvas
          ref={canvasRef}
          width={AVATAR_CANVAS_W}
          height={AVATAR_CANVAS_H}
          className={`w-full h-full object-contain ${posClass} transition-opacity duration-150 ${
            rendering ? 'opacity-80' : 'opacity-100'
          } ${idleBob ? 'sprite-idle-breathe' : ''}`}
        />
      )}
      {failed && (
        <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-amber-200/80">
          Caricamento avatar...
        </span>
      )}
    </div>
  );
}
