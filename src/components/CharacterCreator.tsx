import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Dices,
  Loader2,
  Lock,
  RotateCcw,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import { VILLAGES } from '../game/assets';
import {
  CLAN_COLOR_PRESETS,
  DEFAULT_LOOK_COLORS,
  DIR_LABELS,
  EYE_SWATCHES,
  HAIR_SWATCHES,
  MODULAR_HAIR_OPTIONS,
  OUTFIT_SWATCHES,
  SKIN_SWATCHES,
  bakeIdleDirections,
  captureFrontLeftPng,
  createDefaultLook,
  getVillageSymbolDataUrl,
  sliceRunSpriteSheet,
  type ColorSwatch,
  type IsoDir,
} from '../game/avatarPipeline';
import { CLANS_BY_VILLAGE, getClanInnateDesc, getClanSignatureJutsus } from '../game/clans';
import { makeGearInstance } from '../game/items';
import { getJutsuPaCost, getJutsuPmCost } from '../game/jutsus';
import {
  ALL_ELEMENTS,
  BASE_PA,
  BASE_PM,
  CREATION_STAT_CAP,
  ELEMENT_OFFICIAL_NAMES,
  STAT_KEYS,
  STAT_LABELS,
  buildElementAffinities,
  buildElementResists,
  clampPct,
  computeMaxChakra,
  computeMaxHp,
  getExpForLevel,
  getPlayerElementsList,
  getStatUpgradeCost,
} from '../game/rules';
import { playSfx } from '../game/sfx';
import type { BakedAvatarSprites, Player, PlayerLook, StatKey, Stats } from '../game/types';
import { IconBadge } from './IconBadge';
import { PaperDoll } from './PaperDoll';

interface CharacterCreatorProps {
  onComplete: (player: Player) => void;
  onNotify: (msg: string, tone?: 'info' | 'error' | 'ok') => void;
}

const ELEMENT_OPTIONS = ['Fuoco', 'Acqua', 'Vento', 'Terra', 'Fulmine'];

function computeClanBaseStats(bonus: Partial<Stats> = {}): Stats {
  return {
    cos: 5 + (bonus.cos || 0),
    mnd: 5 + (bonus.mnd || 0),
    agi: 5 + (bonus.agi || 0),
    tai: 5 + (bonus.tai || 0),
    nin: 5 + (bonus.nin || 0),
    gen: 5 + (bonus.gen || 0),
  };
}

interface ColorPickerRowProps {
  label: string;
  value: string;
  swatches: ColorSwatch[];
  onChange: (hex: string) => void;
}

function ColorPickerRow({ label, value, swatches, onChange }: ColorPickerRowProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-100/85">
          {label}
        </span>
        <label className="inline-flex items-center gap-1.5 text-[10px] font-mono text-stone-300 cursor-pointer">
          <span>{value.toUpperCase()}</span>
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-6 h-5 rounded border border-amber-400/40 bg-transparent cursor-pointer"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {swatches.map((sw) => {
          const active = value.toLowerCase() === sw.hex.toLowerCase();
          return (
            <button
              key={`${label}-${sw.hex}`}
              type="button"
              title={sw.label}
              onClick={() => {
                onChange(sw.hex);
                playSfx('click');
              }}
              style={{ backgroundColor: sw.hex }}
              className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                active
                  ? 'border-amber-300 scale-110 ring-2 ring-amber-300/40'
                  : 'border-white/25 hover:border-amber-200/80 hover:scale-105'
              }`}
              aria-label={`${label}: ${sw.label}`}
            />
          );
        })}
      </div>
    </div>
  );
}

export function CharacterCreator({ onComplete, onNotify }: CharacterCreatorProps) {
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [village, setVillage] = useState<string>(VILLAGES[0]);
  const [clanId, setClanId] = useState<string>('none');
  const [selectedElement, setSelectedElement] = useState<string>('Fuoco');
  const [dir, setDir] = useState<IsoDir>(0);
  const [look, setLook] = useState<PlayerLook>(() => createDefaultLook('male', 'none'));

  // Character stats allocation (kept cleanly compact below the pedestal)
  const [stats, setStats] = useState<Stats>(() => computeClanBaseStats(CLANS_BY_VILLAGE[VILLAGES[0]][0].bonus));
  const [pointsLeft, setPointsLeft] = useState(10);
  const [showStatsPanel, setShowStatsPanel] = useState(false);

  // Signature techniques modal
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  // Real chroma-keyed village icons for the left column village grid
  const [villageIcons, setVillageIcons] = useState<Record<string, string>>({});

  // Baking state
  const [isBaking, setIsBaking] = useState(false);
  const [bakingStatus, setBakingStatus] = useState('');
  const [bakingPreview, setBakingPreview] = useState<string | null>(null);
  const [bakeError, setBakeError] = useState<string | null>(null);
  const [pendingIdleSprites, setPendingIdleSprites] = useState<[string, string, string, string] | null>(null);

  const clans = CLANS_BY_VILLAGE[village] || [
    { id: 'none', name: 'Nessun Clan (Shinobi Comune)', bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
  ];
  const clan = clans.find((c) => c.id === clanId) || clans[0];
  const effectiveElement = clan.lockedElement || selectedElement;
  const signatureJutsus = useMemo(() => getClanSignatureJutsus(clan.id), [clan.id]);

  // Load real village symbol icons from the 2x9 chroma-keyed grid
  useEffect(() => {
    let active = true;
    Promise.all(
      VILLAGES.map(async (v) => {
        try {
          const url = await getVillageSymbolDataUrl(v, 0);
          return [v, url] as const;
        } catch {
          return [v, ''] as const;
        }
      })
    ).then((pairs) => {
      if (!active) return;
      const map: Record<string, string> = {};
      pairs.forEach(([k, u]) => {
        if (u) map[k] = u;
      });
      setVillageIcons(map);
    });
    return () => {
      active = false;
    };
  }, []);

  const applyClanSelection = (nextVillage: string, nextClanId: string) => {
    const list = CLANS_BY_VILLAGE[nextVillage] || [];
    const targetClan = list.find((c) => c.id === nextClanId) || list[0];
    setVillage(nextVillage);
    setClanId(targetClan ? targetClan.id : 'none');

    // Reset stat distribution to match the new clan's starting bonuses
    setStats(computeClanBaseStats(targetClan?.bonus));
    setPointsLeft(10);

    // Apply suggested Clan color palette automatically while letting the user tweak afterwards
    const preset = CLAN_COLOR_PRESETS[targetClan?.id || 'none'] || DEFAULT_LOOK_COLORS;
    setLook((prev) => ({
      ...prev,
      skinColor: preset.skinColor,
      eyeColor: preset.eyeColor,
      hairColor: preset.hairColor,
      outfitPrimaryColor: preset.outfitPrimaryColor,
      outfitSecondaryColor: preset.outfitSecondaryColor,
      headbandColor: preset.headbandColor,
      tunicColor: preset.tunicColor,
      pantsColor: preset.pantsColor,
      beltColor: preset.beltColor,
      shoesColor: preset.shoesColor,
    }));
    playSfx('click');
  };

  const handleGenderChange = (nextGender: 'male' | 'female') => {
    setGender(nextGender);
    setLook((prev) => ({
      ...prev,
      gender: nextGender,
      outfitStyle: nextGender === 'female' ? 'outfit_kunoichi' : 'outfit_ninja',
    }));
    playSfx('click');
  };

  const handleResetLook = () => {
    setLook(createDefaultLook(gender, 'none'));
    setDir(0);
    playSfx('click');
    onNotify('Aspetto riportato ai colori e capi predefiniti.', 'info');
  };

  const handleRandomizeLook = () => {
    const rand = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const hair = rand(MODULAR_HAIR_OPTIONS);
    const chosenTunic = rand(OUTFIT_SWATCHES).hex;
    const chosenPants = rand(OUTFIT_SWATCHES).hex;
    const chosenBelt = rand(OUTFIT_SWATCHES).hex;
    const chosenShoes = rand(OUTFIT_SWATCHES).hex;
    setLook({
      gender,
      hairStyle: hair.id,
      outfitStyle: gender === 'female' ? 'outfit_kunoichi' : 'outfit_ninja',
      skinColor: rand(SKIN_SWATCHES).hex,
      eyeColor: rand(EYE_SWATCHES).hex,
      hairColor: rand(HAIR_SWATCHES).hex,
      outfitPrimaryColor: chosenTunic,
      outfitSecondaryColor: gender === 'female' ? chosenTunic : chosenPants,
      headbandColor: '#22304a',
      tunicColor: chosenTunic,
      pantsColor: chosenPants,
      beltColor: chosenBelt,
      shoesColor: chosenShoes,
    });
    playSfx('click');
  };

  const adjustStat = (st: StatKey, delta: number) => {
    const minVal = 5 + ((clan.bonus && clan.bonus[st]) || 0);
    const cur = stats[st];
    if (delta > 0) {
      if (cur >= CREATION_STAT_CAP) return;
      const cost = getStatUpgradeCost(cur);
      if (pointsLeft < cost) {
        onNotify(`Servono ${cost} punti per salire a ${cur + 1}.`, 'error');
        return;
      }
      setStats((prev) => ({ ...prev, [st]: prev[st] + 1 }));
      setPointsLeft((prev) => prev - cost);
      playSfx('click');
    } else {
      if (cur <= minVal) return;
      const refund = getStatUpgradeCost(cur - 1);
      setStats((prev) => ({ ...prev, [st]: prev[st] - 1 }));
      setPointsLeft((prev) => prev + refund);
      playSfx('click');
    }
  };

  const finalizePlayer = (bakedSprites: BakedAvatarSprites) => {
    const trimmed = name.trim();
    const maxHp = computeMaxHp(stats.cos, 1);
    const maxChakra = computeMaxChakra(stats.nin, stats.gen, 1);
    const newPlayer: Player = {
      name: trimmed,
      village,
      clanId: clan.id,
      clanName: clan.name,
      element: effectiveElement,
      look: {
        ...look,
        gender,
        bakedSprites,
      },
      rank: 'Genin',
      level: 1,
      exp: 0,
      nextExp: getExpForLevel(1),
      ryo: 100,
      hp: maxHp,
      maxHp,
      chakra: maxChakra,
      maxChakra,
      freePoints: pointsLeft,
      academyProgress: 0,
      stats: { ...stats },
      jutsus: ['bunshin'],
      jutsuLevels: { bunshin: 1 },
      competences: [],
      equipped: {
        armorObj: makeGearInstance('outfit_base'),
        weaponObjs: [makeGearInstance('wep_kunai')],
      },
      gearBag: [],
      gearStorage: [],
      backpack: { smoke_bomb: 1, ninja_wire: 1 },
      storage: {},
    };
    setIsBaking(false);
    setBakeError(null);
    playSfx('levelUp');
    onComplete(newPlayer);
  };

  const handleCreateAndBake = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      onNotify('Inserisci prima il nome del tuo ninja.', 'error');
      return;
    }

    setBakeError(null);
    setIsBaking(true);
    setBakingStatus('Assemblaggio dei 4 frame Idle del tuo ninja...');

    try {
      const lookForBake: PlayerLook = { ...look, gender };
      const [frontLeftPng, idleDirs] = await Promise.all([
        captureFrontLeftPng(lookForBake, village),
        bakeIdleDirections(lookForBake, village, 160, 210),
      ]);
      setBakingPreview(frontLeftPng);
      setPendingIdleSprites(idleDirs);

      setBakingStatus('Generazione animazioni del tuo ninja in corso...');
      const res = await fetch('/api/generate-run-spritesheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl: frontLeftPng }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        spriteSheetDataUrl?: string;
        error?: string;
      };

      if (!res.ok || !payload.spriteSheetDataUrl) {
        throw new Error(
          payload.error || 'Impossibile generare lo sprite sheet di corsa in questo momento.'
        );
      }

      setBakingStatus('Ritaglio Chroma Key (#FF00FF) e salvataggio frame di corsa...');
      const runFrames = await sliceRunSpriteSheet(payload.spriteSheetDataUrl, 130, 168);

      finalizePlayer({
        idle: idleDirs,
        run: runFrames,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Errore durante la generazione delle animazioni.';
      setBakeError(message);
    }
  };

  const handleContinueWithIdleOnly = () => {
    if (pendingIdleSprites) {
      finalizePlayer({ idle: pendingIdleSprites });
      return;
    }
    setIsBaking(false);
    setBakeError(null);
  };

  // Derived preview metrics
  const hp = computeMaxHp(stats.cos, 1);
  const ch = computeMaxChakra(stats.nin, stats.gen, 1);
  const physResPct = clampPct(clan.physResBonus || 0, 50);
  const effectiveElements = getPlayerElementsList(effectiveElement);
  const resists = buildElementResists(effectiveElements, 0, clan.elementResists, clan.elemResAllBonus || 0);
  const affinities = buildElementAffinities(effectiveElements, clan.elementAffinities);
  const critPct = clampPct(5 + stats.agi * 1.5 + (clan.critBonus || 0), 75);
  const initiative = stats.agi * 4 + stats.gen;
  const mentalRes = stats.gen * 2 + (clan.mentalResBonus || 0);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#171c25] via-[#1d222e] to-[#12161f] text-slate-100 px-3 sm:px-5 py-4 flex flex-col gap-4">
      {/* Compact Dofus Unity Header */}
      <header className="w-full max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.26em] text-amber-300/85 font-semibold">
            Creazione Personaggio · Paper Doll Isometrico
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#f7ecd2] tracking-wide">
            Shinobi Chronicles RPG
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-300 bg-[#11151d]/90 border border-slate-700/70 rounded-lg px-3 py-1.5 tabular-nums">
          <strong className="text-amber-200">{hp} PV</strong>
          <span className="text-slate-600">·</span>
          <strong className="text-sky-300">{ch} PC</strong>
          <span className="text-slate-600">·</span>
          <strong className="text-emerald-300">{BASE_PA} PA / {BASE_PM} PM</strong>
        </div>
      </header>

      {/* Main 3-Column Dofus Unity Layout */}
      <div className="w-full max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)_350px] gap-4 items-start flex-1">
        {/* ================= COLONNA SINISTRA: Sesso, Villaggio, Clan, Innata ================= */}
        <section className="rounded-xl bg-[#1a202c]/95 border border-amber-500/25 shadow-2xl p-4 flex flex-col gap-4">
          {/* Sesso */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90 mb-1.5">
              Sesso
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleGenderChange('male')}
                className={`py-2 px-3 rounded-lg border text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  gender === 'male'
                    ? 'bg-sky-700/90 border-sky-300 text-white shadow-lg shadow-sky-900/40'
                    : 'bg-[#121620] border-slate-700 text-slate-300 hover:border-sky-500/60'
                }`}
              >
                <span className="text-lg leading-none">♂</span>
                Maschio
              </button>
              <button
                type="button"
                onClick={() => handleGenderChange('female')}
                className={`py-2 px-3 rounded-lg border text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  gender === 'female'
                    ? 'bg-rose-700/90 border-rose-300 text-white shadow-lg shadow-rose-900/40'
                    : 'bg-[#121620] border-slate-700 text-slate-300 hover:border-rose-500/60'
                }`}
              >
                <span className="text-lg leading-none">♀</span>
                Femmina
              </button>
            </div>
          </div>

          {/* Villaggio (9 icone reali scontornate) */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90 mb-1.5">
              Villaggio Nascosto
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {VILLAGES.map((v) => {
                const active = v === village;
                const shortName = v.split(' (')[0];
                const symUrl = villageIcons[v];
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => applyClanSelection(v, 'none')}
                    className={`rounded-lg border p-2 flex flex-col items-center gap-1 transition cursor-pointer ${
                      active
                        ? 'bg-amber-600/25 border-amber-400 text-amber-100 shadow-md'
                        : 'bg-[#121620] border-slate-700/80 text-slate-300 hover:border-amber-500/50'
                    }`}
                  >
                    {symUrl ? (
                      <img
                        src={symUrl}
                        alt={shortName}
                        className="w-7 h-7 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
                      />
                    ) : (
                      <IconBadge raw={v} size={24} />
                    )}
                    <span className="text-[10px] font-semibold leading-none truncate max-w-full">
                      {shortName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Griglia Clan con bonus numerici alle 6 statistiche */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90 mb-1.5">
              Clan / Stirpe ({clans.length})
            </div>
            <div className="grid grid-cols-1 gap-1.5 max-h-[230px] overflow-y-auto pr-1">
              {clans.map((c) => {
                const active = c.id === clan.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => applyClanSelection(village, c.id)}
                    className={`text-left rounded-lg border px-2.5 py-2 transition cursor-pointer ${
                      active
                        ? 'bg-amber-900/45 border-amber-400 shadow-inner'
                        : 'bg-[#121620] border-slate-700/80 hover:border-amber-500/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <IconBadge raw={c.id} size={18} />
                        <span className="text-xs font-bold text-slate-100 truncate">{c.name}</span>
                      </span>
                      {c.lockedElement && (
                        <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {STAT_KEYS.map((sk) => {
                        const b = c.bonus?.[sk] || 0;
                        if (b === 0) return null;
                        return (
                          <span
                            key={sk}
                            className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/40 text-emerald-200"
                          >
                            +{b} {STAT_LABELS[sk]}
                          </span>
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Natura del Chakra */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90 mb-1">
              Natura del Chakra
            </div>
            {clan.lockedElement ? (
              <div className="flex items-center gap-2 rounded-lg bg-[#272017] border border-amber-500/40 px-3 py-2 text-xs font-bold text-amber-200">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{clan.lockedElement} (Innato)</span>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-1">
                {ELEMENT_OPTIONS.map((el) => {
                  const active = selectedElement === el;
                  return (
                    <button
                      key={el}
                      type="button"
                      onClick={() => {
                        setSelectedElement(el);
                        playSfx('click');
                      }}
                      title={ELEMENT_OFFICIAL_NAMES[el as keyof typeof ELEMENT_OFFICIAL_NAMES]}
                      className={`py-1.5 rounded-md border flex flex-col items-center gap-0.5 text-[9px] font-bold transition cursor-pointer ${
                        active
                          ? 'bg-sky-800/80 border-sky-300 text-white'
                          : 'bg-[#121620] border-slate-700 text-slate-300 hover:border-sky-400/60'
                      }`}
                    >
                      <IconBadge raw={el} size={16} />
                      <span>{ELEMENT_OFFICIAL_NAMES[el as keyof typeof ELEMENT_OFFICIAL_NAMES]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Descrizione Abilità Innata + Tecniche Firma */}
          <div className="rounded-lg bg-[#121620] border border-amber-500/30 p-3 flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              Abilità Innata
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{getClanInnateDesc(clan.id)}</p>
            {signatureJutsus.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowSignatureModal(true);
                  playSfx('click');
                }}
                className="mt-1 w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md bg-amber-700/80 hover:bg-amber-600 text-amber-50 text-xs font-bold border border-amber-400/50 transition cursor-pointer"
              >
                <ScrollText className="w-3.5 h-3.5" />
                Tecniche Firma del Clan ({signatureJutsus.length})
              </button>
            )}
          </div>
        </section>

        {/* ================= COLONNA CENTRALE: Pedana Isometrica, Rotazione, Nome, Crea ================= */}
        <section className="flex flex-col items-center justify-between gap-4">
          <div className="w-full rounded-2xl bg-gradient-to-b from-[#232b3b] via-[#19202d] to-[#11151d] border border-amber-500/30 shadow-2xl p-4 sm:p-6 flex flex-col items-center gap-4 relative overflow-hidden">
            {/* Ambient radial glow */}
            <div
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full opacity-25 blur-3xl"
              style={{ background: look.tunicColor || look.outfitPrimaryColor || '#2563eb' }}
            />

            {/* Top direction indicator */}
            <div className="relative z-10 flex items-center gap-2 text-xs font-semibold text-amber-200 bg-[#10141c]/80 border border-amber-500/30 rounded-full px-3.5 py-1">
              <span>{DIR_LABELS[dir]}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300">{clan.name.split(' (')[0]}</span>
            </div>

            {/* Isometric Stage + Rotate Arrows */}
            <div className="relative z-10 w-full flex items-center justify-center gap-2 sm:gap-5 py-2">
              <button
                type="button"
                aria-label="Ruota a sinistra"
                onClick={() => {
                  setDir((prev) => (((prev + 3) % 4) as IsoDir));
                  playSfx('click');
                }}
                className="w-11 h-11 rounded-full bg-[#121620]/90 hover:bg-amber-700/80 border border-amber-400/50 text-amber-200 flex items-center justify-center shadow-lg transition cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              {/* Pedestal & live animated 5-layer paper-doll */}
              <div className="relative w-[260px] sm:w-[300px] h-[350px] sm:h-[395px] flex items-end justify-center">
                {/* Isometric Dofus Unity Pedestal */}
                <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-[230px] h-[74px] flex items-center justify-center">
                  <svg viewBox="0 0 240 82" className="w-full h-full drop-shadow-[0_12px_22px_rgba(0,0,0,0.65)]">
                    {/* Lower stone base */}
                    <polygon points="120,22 228,48 120,76 12,48" fill="#171d29" stroke="#52607a" strokeWidth="1.5" />
                    {/* Middle beveled rim */}
                    <polygon points="120,16 218,41 120,66 22,41" fill="#273144" stroke="#c89d54" strokeWidth="2" />
                    {/* Glowing top tile */}
                    <polygon points="120,20 202,41 120,61 38,41" fill="#324159" stroke="#f3cf7a" strokeWidth="1" opacity="0.92" />
                    {/* Subtle contact shadow under feet */}
                    <ellipse cx="120" cy="42" rx="44" ry="12" fill="rgba(0,0,0,0.5)" />
                  </svg>
                </div>

                {/* Live modular character */}
                <div className="relative z-10 w-[250px] sm:w-[280px] h-[335px] sm:h-[372px] mb-5">
                  <PaperDoll
                    look={look}
                    village={village}
                    dir={dir}
                    objectPosition="bottom"
                    idleBob
                    preferLiveCanvas
                  />
                </div>
              </div>

              <button
                type="button"
                aria-label="Ruota a destra"
                onClick={() => {
                  setDir((prev) => (((prev + 1) % 4) as IsoDir));
                  playSfx('click');
                }}
                className="w-11 h-11 rounded-full bg-[#121620]/90 hover:bg-amber-700/80 border border-amber-400/50 text-amber-200 flex items-center justify-center shadow-lg transition cursor-pointer shrink-0"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>

            {/* Direct 4-angle switcher dots */}
            <div className="relative z-10 flex flex-wrap justify-center gap-1.5">
              {([0, 1, 2, 3] as IsoDir[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDir(d);
                    playSfx('click');
                  }}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                    dir === d
                      ? 'bg-amber-600/85 border-amber-300 text-white'
                      : 'bg-[#121620] border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {d === 0 ? 'SO' : d === 1 ? 'SE' : d === 2 ? 'NO' : 'NE'}
                </button>
              ))}
            </div>

            {/* Name Input + CREA NINJA / GIOCA */}
            <div className="relative z-10 w-full max-w-md flex flex-col gap-3 pt-2 border-t border-slate-700/70">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90 text-center">
                  Nome Ninja
                </span>
                <input
                  type="text"
                  value={name}
                  maxLength={28}
                  placeholder="Es. Akira Uchiha"
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-center bg-[#0f131b] border-2 border-amber-500/45 focus:border-amber-300 rounded-xl px-4 py-2.5 text-lg font-display font-bold text-amber-50 placeholder:text-slate-500 focus:outline-none shadow-inner"
                />
              </label>

              <button
                type="button"
                onClick={() => void handleCreateAndBake()}
                disabled={isBaking}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#b91c1c] via-[#d97706] to-[#b45309] hover:from-[#dc2626] hover:to-[#d97706] text-[#fff8e7] font-display text-lg font-bold tracking-wider uppercase shadow-xl shadow-black/50 border border-amber-300/60 transition cursor-pointer disabled:opacity-60"
              >
                CREA NINJA / GIOCA
              </button>
            </div>
          </div>

          {/* Collapsible / compact Stats & Resistances bar */}
          <div className="w-full rounded-xl bg-[#1a202c]/95 border border-slate-700/80 p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-xs tabular-nums">
                <strong className="text-amber-200 font-display text-sm">Caratteristiche</strong>
                <span className="text-emerald-300 font-bold">Punti: {pointsLeft}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowStatsPanel((prev) => !prev)}
                className="text-[11px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
              >
                {showStatsPanel ? 'Nascondi dettagli' : 'Distribuisci punti (opzionale)'}
              </button>
            </div>

            {showStatsPanel && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {STAT_KEYS.map((sk) => {
                  const val = stats[sk];
                  const minAllowed = 5 + ((clan.bonus && clan.bonus[sk]) || 0);
                  const cost = getStatUpgradeCost(val);
                  return (
                    <div
                      key={sk}
                      className="rounded-lg bg-[#121620] border border-slate-700/80 p-2 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-200 truncate">{STAT_LABELS[sk]}</span>
                        <span className="font-bold text-amber-200 tabular-nums">{val}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          disabled={val <= minAllowed}
                          onClick={() => adjustStat(sk, -1)}
                          className="flex-1 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-xs font-bold disabled:opacity-35 cursor-pointer"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          disabled={val >= CREATION_STAT_CAP || pointsLeft < cost}
                          onClick={() => adjustStat(sk, 1)}
                          className="flex-1 py-0.5 rounded bg-amber-700 hover:bg-amber-600 text-xs font-bold disabled:opacity-35 tabular-nums cursor-pointer"
                        >
                          +{cost}pt
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 border-t border-slate-700/70 pt-2 tabular-nums">
              <span>Crit: <strong className="text-amber-300">{critPct}%</strong></span>
              <span>Iniz: <strong className="text-amber-200">{initiative}</strong></span>
              <span>Res. Fis: <strong className="text-sky-300">{physResPct}%</strong></span>
              <span>Res. Ment: <strong className="text-violet-300">{mentalRes}</strong></span>
              <div className="flex flex-wrap gap-x-2 text-[10px]">
                {ALL_ELEMENTS.map((el) => (
                  <span key={el}>
                    <strong className="text-amber-100">{ELEMENT_OFFICIAL_NAMES[el]}</strong>{' '}
                    <span className="text-emerald-300">+{affinities[el]}%</span>/
                    <span className="text-sky-300">{resists[el]}%</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================= COLONNA DESTRA: Capelli, Completo, Palette & Picker ================= */}
        <section className="rounded-xl bg-[#1a202c]/95 border border-amber-500/25 shadow-2xl p-4 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-700/70 pb-2">
            <h2 className="font-display text-base font-bold text-amber-200">Aspetto & Colori</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRandomizeLook}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-700/85 hover:bg-indigo-600 text-[11px] font-bold text-white border border-indigo-400/50 transition cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5" />
                Casuale
              </button>
              <button
                type="button"
                onClick={handleResetLook}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-700 hover:bg-slate-600 text-[11px] font-bold text-slate-100 border border-slate-500/60 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* Stile Capelli */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/85 mb-1.5">
              Acconciatura
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MODULAR_HAIR_OPTIONS.map((h) => {
                const active = look.hairStyle === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setLook((prev) => ({ ...prev, hairStyle: h.id }));
                      playSfx('click');
                    }}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                      active
                        ? 'bg-amber-700/75 border-amber-300 text-white'
                        : 'bg-[#121620] border-slate-700 text-slate-300 hover:border-amber-400/50'
                    }`}
                  >
                    {h.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Completo pre-assemblato (vincolato al sesso) */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/85 mb-1.5">
              Completo
            </div>
            <div className="py-1.5 px-3 rounded-lg border border-amber-400/35 bg-[#121620] text-[11px] font-bold text-amber-100 flex items-center justify-between gap-2">
              <span>{gender === 'female' ? 'Completo Kunoichi' : 'Completo Ninja Base'}</span>
              <Lock className="w-3.5 h-3.5 text-amber-300/75" />
            </div>
          </div>

          {/* Color Pickers & Quick Swatches */}
          <div className="flex flex-col gap-2.5 pt-1 border-t border-slate-700/70 max-h-[540px] overflow-y-auto pr-1">
            <ColorPickerRow
              label={gender === 'male' ? 'Colore Pelle' : 'Pelle'}
              value={look.skinColor || DEFAULT_LOOK_COLORS.skinColor}
              swatches={SKIN_SWATCHES}
              onChange={(hex) => setLook((prev) => ({ ...prev, skinColor: hex }))}
            />
            <ColorPickerRow
              label={gender === 'male' ? 'Colore Occhi' : 'Occhi'}
              value={look.eyeColor || DEFAULT_LOOK_COLORS.eyeColor}
              swatches={EYE_SWATCHES}
              onChange={(hex) => setLook((prev) => ({ ...prev, eyeColor: hex }))}
            />
            <ColorPickerRow
              label={gender === 'male' ? 'Colore Capelli' : 'Capelli'}
              value={look.hairColor || DEFAULT_LOOK_COLORS.hairColor}
              swatches={HAIR_SWATCHES}
              onChange={(hex) => setLook((prev) => ({ ...prev, hairColor: hex }))}
            />
            {gender === 'male' ? (
              <>
                <ColorPickerRow
                  label="Colore Tunica"
                  value={look.tunicColor || look.outfitPrimaryColor || DEFAULT_LOOK_COLORS.tunicColor}
                  swatches={OUTFIT_SWATCHES}
                  onChange={(hex) =>
                    setLook((prev) => ({
                      ...prev,
                      tunicColor: hex,
                      outfitPrimaryColor: hex,
                    }))
                  }
                />
                <ColorPickerRow
                  label="Colore Pantaloni"
                  value={look.pantsColor || look.outfitSecondaryColor || DEFAULT_LOOK_COLORS.pantsColor}
                  swatches={OUTFIT_SWATCHES}
                  onChange={(hex) =>
                    setLook((prev) => ({
                      ...prev,
                      pantsColor: hex,
                      outfitSecondaryColor: hex,
                    }))
                  }
                />
                <ColorPickerRow
                  label="Colore Cintura"
                  value={look.beltColor || DEFAULT_LOOK_COLORS.beltColor}
                  swatches={OUTFIT_SWATCHES}
                  onChange={(hex) => setLook((prev) => ({ ...prev, beltColor: hex }))}
                />
                <ColorPickerRow
                  label="Colore Scarpe"
                  value={look.shoesColor || DEFAULT_LOOK_COLORS.shoesColor}
                  swatches={OUTFIT_SWATCHES}
                  onChange={(hex) => setLook((prev) => ({ ...prev, shoesColor: hex }))}
                />
              </>
            ) : (
              <ColorPickerRow
                label="Colore Vestiti"
                value={look.outfitPrimaryColor || DEFAULT_LOOK_COLORS.outfitPrimaryColor}
                swatches={OUTFIT_SWATCHES}
                onChange={(hex) =>
                  setLook((prev) => ({
                    ...prev,
                    outfitPrimaryColor: hex,
                    outfitSecondaryColor: hex,
                  }))
                }
              />
            )}
          </div>
        </section>
      </div>

      {/* Modal: Tecniche Firma del Clan */}
      {showSignatureModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-[#1a202c] border border-amber-500/50 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-700 bg-[#131822]">
              <div className="flex items-center gap-2">
                <IconBadge raw={clan.id} size={24} />
                <h3 className="font-display text-lg font-bold text-amber-200">
                  Tecniche Firma — {clan.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSignatureModal(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex flex-col gap-2.5 max-h-[65vh] overflow-y-auto">
              {signatureJutsus.map((j) => (
                <div
                  key={j.id}
                  className="rounded-lg bg-[#121620] border border-slate-700/80 p-3 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-amber-100">{j.name}</strong>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-sky-300 tabular-nums">
                      Liv. {j.minLvl} · {getJutsuPaCost(j)} PA
                      {getJutsuPmCost(j) > 0 ? ` + ${getJutsuPmCost(j)} PM` : ''} · {j.chakra} PC
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-amber-300/90">{j.formulaText}</p>
                  <p className="text-xs text-slate-300 leading-relaxed">{j.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Loader: Baking animazioni di corsa via Gemini Image */}
      {isBaking && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#1a202c] border border-amber-500/50 shadow-2xl p-6 flex flex-col items-center text-center gap-4">
            {bakingPreview && (
              <div className="w-28 h-36 rounded-xl bg-[#10141c] border border-amber-400/40 p-2 flex items-center justify-center">
                <img
                  src={bakingPreview}
                  alt="Anteprima ninja"
                  className="w-full h-full object-contain sprite-idle-breathe"
                />
              </div>
            )}

            {!bakeError ? (
              <>
                <Loader2 className="w-9 h-9 text-amber-300 animate-spin" />
                <div className="flex flex-col gap-1">
                  <h3 className="font-display text-lg font-bold text-amber-100">
                    Generazione animazioni del tuo ninja in corso...
                  </h3>
                  <p className="text-xs text-slate-300">{bakingStatus}</p>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-3 w-full">
                <h3 className="font-display text-lg font-bold text-rose-300">
                  Generazione animazioni non completata
                </h3>
                <p className="text-xs text-slate-200 bg-rose-950/60 border border-rose-500/40 rounded-lg p-3 leading-relaxed">
                  {bakeError}
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCreateAndBake()}
                    className="py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Riprova
                  </button>
                  <button
                    type="button"
                    onClick={handleContinueWithIdleOnly}
                    className="py-2 px-3 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
                  >
                    Entra con Idle 4D
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
