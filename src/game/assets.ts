import spritePlayerDark from '../assets/images/sprite_player_dark_1798065226815.jpg';
import spritePlayerRed from '../assets/images/sprite_player_red_1798065225930.jpg';
import spritePlayerGreen from '../assets/images/sprite_player_green_1798071704694.jpg';
import spritePlayerCloak from '../assets/images/sprite_player_cloak_1798071703952.jpg';
import playerWalkDark from '../assets/images/player_walk_dark_1798071704167.jpg';
import playerWalkRed from '../assets/images/player_walk_red_1798071703873.jpg';
import spriteEnemyTaijutser from '../assets/images/sprite_enemy_taijutser_1798065228108.jpg';
import spriteEnemyNinjutser from '../assets/images/sprite_enemy_ninjutser_1798065227972.jpg';
import spriteEnemyGenjutser from '../assets/images/sprite_enemy_genjutser_1798065228569.jpg';
import spriteEnemyHybrid from '../assets/images/sprite_enemy_hybrid_1798065228000.jpg';
import type { EnemyRole } from './types';

export const OUTFIT_STYLES: Record<string, string> = {
  'Stile A': '/assets/aistudio/Stile_A_fb290c13.png',
  'Stile B': '/assets/aistudio/Stile_B_ea86c368.png',
  'Stile C': '/assets/aistudio/Stile_C_d2684885.png',
  'Stile D': '/assets/aistudio/Stile_D_ad5ef885.png',
  'Stile E': '/assets/aistudio/Stile_E_48485050.png',
  'Stile F': '/assets/aistudio/Stile_F_5085ac0f.png',
  'Stile G': '/assets/aistudio/Stile_G_4eebcdef.png',
  'Stile H': '/assets/aistudio/Stile_H_97e75ca0.png',
};

export const HAIR_STYLES: Record<string, string> = {
  'Acconciatura A': '/assets/aistudio/Acconciatura_A_88e8373f.png',
  'Acconciatura B': '/assets/aistudio/Acconciatura_B_53bf02dc.png',
  'Acconciatura C': '/assets/aistudio/Acconciatura_C_a26995c5.png',
};

export const HEADBAND_ASSETS: Record<string, string> = {
  'Foglia (Konoha)': '/assets/aistudio/Copricapo_Foglia_39eb2bfe.png',
  'Sabbia (Suna)': '/assets/aistudio/Copricapo_Sabbia_b6213509.png',
  'Nebbia (Kiri)': '/assets/aistudio/Copricapo_Nebbia_3d503812.png',
  'Nuvola (Kumo)': '/assets/aistudio/Copricapo_Nuvola_9db219ed.png',
  'Roccia (Iwa)': '/assets/aistudio/Copricapo_Roccia_6f336394.png',
  'Pioggia (Ame)': '/assets/aistudio/Copricapo_Pioggia_13b32a8b.png',
  'Suono (Oto)': '/assets/aistudio/Copricapo_Suono_6533d16c.png',
  'Cascata (Taki)': '/assets/aistudio/Copricapo_Cascata_bd9a5035.png',
  'Erba (Kusa)': '/assets/aistudio/Copricapo_Erba_ceebd320.png',
};

export const VILLAGE_MAP_ASSETS: Record<string, string> = {
  'Foglia (Konoha)': '/assets/aistudio/villaggio_konoha_971304a3.png',
  'Sabbia (Suna)': '/assets/aistudio/villaggio_suna_8cb361d1.png',
  'Nebbia (Kiri)': '/assets/aistudio/villaggio_kiri_4c8440c7.png',
  'Nuvola (Kumo)': '/assets/aistudio/villaggio_kumo_9418173f.png',
  'Roccia (Iwa)': '/assets/aistudio/villaggio_iwa_b7da70ea.png',
  'Pioggia (Ame)': '/assets/aistudio/villaggio_ame_7161cb71.png',
  'Suono (Oto)': '/assets/aistudio/villaggio_oto_ce02672a.png',
  'Cascata (Taki)': '/assets/aistudio/villaggio_taki_e081da49.png',
  'Erba (Kusa)': '/assets/aistudio/villaggio_kusa_94b58ef8.png',
};

export const PLAYER_SPRITE_ASSETS = {
  dark: spritePlayerDark,
  red: spritePlayerRed,
};

export const ENEMY_ROLE_SPRITES: Record<EnemyRole, string> = {
  Taijutser: spriteEnemyTaijutser,
  Ninjutser: spriteEnemyNinjutser,
  Genjutser: spriteEnemyGenjutser,
  Ibrido: spriteEnemyHybrid,
};

const ELEMENT_ENEMY_FILTER: Record<string, { filter: string; accent: string }> = {
  Fuoco: { filter: 'hue-rotate(-32deg) saturate(1.22) brightness(1.03)', accent: '#ef4444' },
  Acqua: { filter: 'hue-rotate(15deg) saturate(1.18) brightness(1.04)', accent: '#0ea5e9' },
  Vento: { filter: 'hue-rotate(-118deg) saturate(1.12) brightness(1.05)', accent: '#10b981' },
  Terra: { filter: 'sepia(0.38) hue-rotate(-12deg) saturate(1.16) brightness(0.98)', accent: '#d97706' },
  Fulmine: { filter: 'hue-rotate(48deg) saturate(1.25) brightness(1.06)', accent: '#eab308' },
};

const ROLE_BASE_FILTER: Record<EnemyRole, string> = {
  Taijutser: 'contrast(1.04)',
  Ninjutser: 'saturate(1.08)',
  Genjutser: 'contrast(1.05) saturate(1.1)',
  Ibrido: 'contrast(1.06)',
};

export function getEnemySpriteConfig(enemy: {
  role: EnemyRole;
  element?: string;
  name?: string;
  isBoss?: boolean;
}): { src: string; filter: string; scale: number; accent: string } {
  const src = ENEMY_ROLE_SPRITES[enemy.role] || ENEMY_ROLE_SPRITES.Ibrido;
  const elKey = (enemy.element || '').split(' ')[0];
  const elCfg = ELEMENT_ENEMY_FILTER[elKey];
  // Vary filter subtly by role + element so different specialists & elements stand out immediately
  let filter = ROLE_BASE_FILTER[enemy.role] || 'none';
  if (elCfg) {
    filter =
      enemy.role === 'Ninjutser'
        ? elCfg.filter
        : enemy.role === 'Genjutser'
        ? `${elCfg.filter} contrast(1.06)`
        : `${ROLE_BASE_FILTER[enemy.role]} ${elCfg.filter}`;
  }
  const n = (enemy.name || '').toLowerCase();
  const isEliteOrBoss =
    Boolean(enemy.isBoss) ||
    n.includes('comandante') ||
    n.includes('leggendario') ||
    n.includes('supremo') ||
    n.includes('esaminatore') ||
    n.includes('maestro') ||
    n.includes('élite');
  const scale = isEliteOrBoss ? 1.09 : 1.0;
  const accent = elCfg?.accent || (enemy.role === 'Genjutser' ? '#a855f7' : enemy.role === 'Ninjutser' ? '#0284c7' : enemy.role === 'Taijutser' ? '#dc2626' : '#d97706');
  return { src, filter, scale, accent };
}

export function getPlayerSpriteConfig(outfitStyle?: string): {
  src: string;
  walkSrc: string;
  filter: string;
} {
  switch (outfitStyle) {
    case 'Stile B':
      return { src: spritePlayerRed, walkSrc: playerWalkRed, filter: 'none' };
    case 'Stile C':
      return {
        src: spritePlayerCloak,
        walkSrc: playerWalkDark,
        filter: 'sepia(0.32) saturate(1.06) brightness(1.02)',
      };
    case 'Stile D':
      return { src: spritePlayerGreen, walkSrc: playerWalkDark, filter: 'none' };
    case 'Stile E':
      return {
        src: spritePlayerDark,
        walkSrc: playerWalkDark,
        filter: 'brightness(1.16) contrast(0.95) saturate(0.75)',
      };
    case 'Stile F':
      return {
        src: spritePlayerRed,
        walkSrc: playerWalkRed,
        filter: 'grayscale(0.9) brightness(0.78) contrast(1.12)',
      };
    case 'Stile G':
      return {
        src: spritePlayerRed,
        walkSrc: playerWalkRed,
        filter: 'hue-rotate(42deg) saturate(1.25) brightness(1.08)',
      };
    case 'Stile H':
      return {
        src: spritePlayerGreen,
        walkSrc: playerWalkDark,
        filter: 'sepia(0.45) hue-rotate(-18deg) saturate(1.15) brightness(1.04)',
      };
    default:
      return { src: spritePlayerDark, walkSrc: playerWalkDark, filter: 'none' };
  }
}

export const ARENA_BACKDROP_ASSET = '/assets/aistudio/arena_konoha_b721bc8b.png';

export const VILLAGES = Object.keys(VILLAGE_MAP_ASSETS);
export const OUTFIT_KEYS = Object.keys(OUTFIT_STYLES);
export const HAIR_KEYS = Object.keys(HAIR_STYLES);

export function getOutfitSrc(style?: string): string {
  return (style && OUTFIT_STYLES[style]) || OUTFIT_STYLES['Stile A'];
}

export function getHairSrc(style?: string): string {
  return (style && HAIR_STYLES[style]) || HAIR_STYLES['Acconciatura A'];
}

export function getHeadbandSrc(village?: string): string {
  return (village && HEADBAND_ASSETS[village]) || HEADBAND_ASSETS['Foglia (Konoha)'];
}

export function getVillageMapSrc(village?: string): string {
  return (village && VILLAGE_MAP_ASSETS[village]) || VILLAGE_MAP_ASSETS['Foglia (Konoha)'];
}

export function hexToCssFilter(hex?: string): string {
  if (!hex || hex === 'original' || !hex.startsWith('#') || hex.length !== 7) return 'none';
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const deg = Math.round(h);
  const sat = s < 0.15 ? 15 : Math.round(90 + s * 140);
  const bri = Math.round(55 + l * 105);
  return `hue-rotate(${deg}deg) saturate(${sat}%) brightness(${bri}%)`;
}
