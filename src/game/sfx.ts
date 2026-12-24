type SfxKind = 'click' | 'step' | 'hit' | 'crit' | 'jutsu' | 'heal' | 'miss' | 'victory' | 'defeat' | 'levelUp';

let audioCtx: AudioContext | null = null;
let muted = false;

export function isSfxMuted(): boolean {
  return muted;
}

export function setSfxMuted(val: boolean): void {
  muted = val;
}

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  endFreq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.08,
  delay = 0
): void {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSfx(kind: SfxKind): void {
  const ctx = getCtx();
  if (!ctx) return;
  switch (kind) {
    case 'click':
      tone(ctx, 520, 420, 0.055, 'triangle', 0.04);
      break;
    case 'step':
      tone(ctx, 180, 110, 0.07, 'sine', 0.05);
      break;
    case 'hit':
      tone(ctx, 210, 68, 0.14, 'sawtooth', 0.07);
      break;
    case 'crit':
      tone(ctx, 320, 82, 0.18, 'sawtooth', 0.09);
      tone(ctx, 640, 880, 0.16, 'triangle', 0.06, 0.04);
      break;
    case 'jutsu':
      tone(ctx, 280, 740, 0.22, 'sine', 0.07);
      tone(ctx, 420, 960, 0.18, 'triangle', 0.04, 0.05);
      break;
    case 'heal':
      tone(ctx, 440, 660, 0.18, 'sine', 0.055);
      tone(ctx, 554, 880, 0.22, 'sine', 0.05, 0.09);
      break;
    case 'miss':
      tone(ctx, 260, 160, 0.12, 'triangle', 0.04);
      break;
    case 'victory':
      tone(ctx, 392, 392, 0.12, 'triangle', 0.07, 0);
      tone(ctx, 523, 523, 0.12, 'triangle', 0.07, 0.11);
      tone(ctx, 659, 659, 0.18, 'triangle', 0.07, 0.22);
      tone(ctx, 784, 784, 0.34, 'triangle', 0.08, 0.34);
      break;
    case 'defeat':
      tone(ctx, 293, 247, 0.22, 'sawtooth', 0.05, 0);
      tone(ctx, 220, 146, 0.38, 'sawtooth', 0.05, 0.2);
      break;
    case 'levelUp':
      tone(ctx, 523, 523, 0.1, 'triangle', 0.06, 0);
      tone(ctx, 659, 659, 0.1, 'triangle', 0.06, 0.09);
      tone(ctx, 784, 784, 0.12, 'triangle', 0.06, 0.18);
      tone(ctx, 1046, 1046, 0.3, 'triangle', 0.07, 0.28);
      break;
  }
}
