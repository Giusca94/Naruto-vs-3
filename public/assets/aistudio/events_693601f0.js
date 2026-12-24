const MISSION_RANK_RULES = {
  D: { minLvl: 1, maxLvl: 4, reqRank: "Genin", label: "🍃 Grado D (Liv. 1-4)" },
  C: { minLvl: 3, maxLvl: 7, reqRank: "Genin", label: "🌫️ Grado C (Liv. 3-7)" },
  B: { minLvl: 5, maxLvl: 10, reqRank: "Chunin", label: "⚡ Grado B (Chunin, Liv. 5-10)" },
  A: { minLvl: 10, maxLvl: 14, reqRank: "Jonin", label: "🔥 Grado A (Jonin, Liv. 10-14)" },
  S: { minLvl: 15, maxLvl: 20, reqRank: "Kage", label: "👑 Grado S (Kage, Liv. 15-20)" },
  EXAM_CHUNIN: { minLvl: 5, maxLvl: 6, reqRank: "Genin", nextRank: "Chunin", label: "🎖️ Esame di Promozione Chunin (Liv. 5+)" },
  EXAM_JONIN:  { minLvl: 10, maxLvl: 11, reqRank: "Chunin", nextRank: "Jonin", label: "⚔️ Prova di Promozione Jonin (Liv. 10+)" },
  EXAM_KAGE:   { minLvl: 15, maxLvl: 16, reqRank: "Jonin", nextRank: "Kage", label: "👑 Prova Suprema Kage (Liv. 15+)" }
};

const MISSION_TEMPLATES = {
  D: [
    {
      title: "L'Ombra sulla Carovana del Tè",
      biome: "forest",
      client: "Gilda dei Mercanti del Paese del Tè",
      difficultyStars: 2,
      rewardMult: 1.15,
      startLocation: "🏛️ Ufficio Assegnazione Missioni — Una carovana carica di erbe medicinali rare è scomparsa lungo la Vecchia Strada Commerciale.",
      stages: [
        {
          type: "dialogue",
          location: "🏚️ Locanda del Vecchio Mulino — Crocevia Commerciale",
          desc: "Dietro il bancone di legno scheggiato, l'oste Goro asciuga lentamente un boccale lanciando occhiate nervose verso la porta del retro.",
          npcName: "Locandiere Goro",
          npcOpening: "«Un altro ninja del villaggio? Non ho visto nessuna carovana con lo stemma della Gilda, e meno domande fai, più a lungo resti intero.»",
          npcTopics: {
            ask: "«Ieri sera al tramonto due uomini con coprifronti sfregiati hanno comprato razioni per tre giorni e hanno parlato di un magazzino nella Gola dei Corvi.»",
            persuade: "«Vedo che il Villaggio prende sul serio la sicurezza... Il loro capo ha una vecchia ferita alla spalla destra (-3 Difesa). Passa dal sentiero alto!»",
            threaten: "«Metti giù quell'arma! Sono nella Gola dei Corvi a est del mulino, ma ora avrai già messo in allarme le loro vedette!»"
          }
        },
        {
          type: "skill_check",
          location: "🌲 Sentiero Rialzato della Gola dei Corvi",
          desc: "In basso, tra gli alberi contorti, scorgi il bagliore di un fuoco da campo e una sentinella appoggiata a un tronco.",
          stat: "agi",
          statLabel: "🥾 Agilità (Infiltrazione Silenziosa)",
          dc: 12,
          successText: "Scivoli lungo le rocce come un'ombra silenziosa e piombi sulla sentinella prima che possa reagire (-20 HP iniziali al nemico)!",
          failText: "Un appiglio di terriccio cede sotto il tuo stivale! I banditi scattano subito in assetto da battaglia.",
          stealthDamage: 20
        }
      ],
      combatLocation: "⛰️ Radura Accampamento nella Gola dei Corvi",
      enemies: [{ gx: 9, gy: 2 }]
    },
    {
      title: "Intrigo al Porto Fluviale di Kawa",
      biome: "river",
      client: "Capitano della Guardia Fluviale",
      difficultyStars: 3,
      rewardMult: 1.4,
      startLocation: "⚓ Molo di Partenza sul Grande Fiume — Da settimane qualcuno sottrae armi e rotoli cifrati dai magazzini doganali nella nebbia.",
      stages: [
        {
          type: "dialogue",
          location: "🏮 Taverna del Pescatore Guercio — Quartiere Portuale",
          desc: "Al tavolo d'angolo siede Taro, un vecchio barcaiolo che conosce ogni movimento notturno lungo i canali.",
          npcName: "Barcaiolo Taro",
          npcOpening: "«La nebbia sul fiume inghiotte molte cose stanotte, giovane shinobi. Cosa ti porta nel quartiere più marcio del porto?»",
          npcTopics: {
            ask: "«Stanotte una chiatta senza lanterne ha attraccato al Magazzino 4 con a bordo due ninja rinnegati.»",
            persuade: "«Prendi la chiave della passerella sopraelevata del Magazzino 4: potrai colpirli quando hanno la guardia abbassata (-3 Difesa)!»",
            threaten: "«Tieni a freno la lingua! I contrabbandieri sono al Magazzino 4, ma hanno vedette su ogni tetto!»"
          }
        },
        {
          type: "skill_check",
          location: "🌫️ Passerella Sospesa sui Canali Nebbiosi",
          desc: "L'umidità densa e i vapori chimici scaricati dalle concerie rendono l'aria pesante mentre ti avvicini al Magazzino 4.",
          stat: "cos",
          statLabel: "🛡️ Costituzione (Resistenza ai Vapori)",
          dc: 13,
          successText: "Controlli il respiro e reggi senza alcuna fatica l'aria gelida e satura di vapori chimici!",
          failText: "I vapori irritanti ti fanno tossire prima dello scontro (-15 HP)."
        }
      ],
      combatLocation: "🏭 Navata Centrale del Magazzino 4",
      enemies: [{ gx: 9, gy: 1 }, { gx: 10, gy: 4 }]
    }
  ],
  C: [
    {
      title: "Ombre nella Gola di Pietra",
      biome: "desert",
      client: "Carovana del Paese del Vento",
      difficultyStars: 3,
      rewardMult: 1.3,
      startLocation: "🏜️ Avamposto Roccioso — Una carovana mercante è bloccata nella gola da una frana provocata con arte della Terra.",
      stages: [
        {
          type: "dialogue",
          location: "⛺ Campo Base della Carovana",
          desc: "Il capocarovana Baki osserva le creste rocciose dove brillano riflessi metallici.",
          npcName: "Capocarovana Baki",
          npcOpening: "«Quei disertori chiedono tutto il nostro carico per lasciarci passare. Come intendi muoverti?»",
          npcTopics: {
            ask: "«Il loro capo usa tecniche di Fuoco e ha un compagno esperto di illusioni.»",
            persuade: "«Ecco la mappa dei cunicoli laterali: potrai aggirarli senza farti vedere (-3 Difesa)!»",
            threaten: "«Fai pure di testa tua, ma sono appostati sulle rocce!»"
          }
        }
      ],
      combatLocation: "🪨 Canyon delle Rovine Antiche",
      enemies: [{ gx: 9, gy: 1 }, { gx: 10, gy: 4 }]
    }
  ],

  B: [
    {
      title: "Caccia al Covo dei Nukenin",
      biome: "river",
      client: "Comando Chunin",
      difficultyStars: 4,
      rewardMult: 1.4,
      startLocation: "🌫️ Confine della Valle Nebbiosa — Una squadra di disertori ha stabilito un rifugio in un santuario semi-sommerso.",
      stages: [
        {
          type: "skill_check",
          location: "⚡ Sigillo d'Ingresso del Santuario",
          desc: "Una barriera di chakra elettrico sbarra il portone principale.",
          stat: "nin",
          statLabel: "🔮 Ninjutsu (Analisi Chakra)",
          dc: 14,
          successText: "Sciogli il flusso del sigillo ed entri indisturbato!",
          failText: "La barriera ti respinge con una scossa prima di cedere (-15 HP)."
        }
      ],
      combatLocation: "🌊 Santuario Sommerso",
      enemies: [{ role: "Taijutser", element: "Fulmine", gx: 9, gy: 1 }, { role: "Ninjutser", element: "Acqua", gx: 10, gy: 4 }]
    }
  ],
  A: [
    {
      title: "Intercettazione dell'Élite",
      biome: "temple",
      client: "Ufficio del Kage",
      difficultyStars: 5,
      rewardMult: 1.5,
      startLocation: "🔥 Fortezza di Confine — Due sicari di alto rango stanno trasportando informazioni riservate verso il confine.",
      stages: [
        {
          type: "skill_check",
          location: "🏯 Mura Esterne del Tempio",
          desc: "Le sentinelle pattugliano le tettoie con visuale incrociata.",
          stat: "agi",
          statLabel: "🥾 Agilità (Infiltrazione)",
          dc: 16,
          successText: "Superi le guardie come un'ombra fino al cortile centrale!",
          failText: "Vieni individuato dall'alto e attaccato subito!"
        }
      ],
      combatLocation: "⛩️ Cortile del Tempio Cremisi",
      enemies: [{ name: "Comandante Nukenin", role: "Ibrido", element: "Fuoco", gx: 9, gy: 2 }, { role: "Genjutser", element: "Fulmine", gx: 10, gy: 4 }]
    }
  ],
  S: [
    {
      title: "Minaccia Livello Kage: L'Erede del Cataclisma",
      biome: "temple",
      client: "Vertice Straordinario dei Cinque Kage",
      difficultyStars: 5,
      rewardMult: 1.6,
      startLocation: "👑 Torre del Kage — Un ninja leggendario al vertice del Libro Bingo sta concentrando un chakra colossale nella Valle della Fine.",
      stages: [
        {
          type: "skill_check",
          location: "⚡ Tempesta Magnetica del Cratere",
          desc: "Mentre scendi verso il fondo della valle, scariche di chakra puro e onde d'urto investono l'intero pendio.",
          stat: "cos",
          statLabel: "🛡️ Costituzione (Volontà & Resistenza Suprema)",
          dc: 18,
          successText: "Avanzi indomito attraverso la tempesta di chakra senza subire nemmeno un graffio!",
          failText: "La pressione schiacciante ti ferisce prima ancora che il duello abbia inizio (-35 HP)."
        }
      ],
      combatLocation: "💥 Altare della Valle della Fine",
      enemies: [{ name: "Ninja Leggendario del Libro Bingo", role: "Ibrido", element: "Fulmine", gx: 9, gy: 2 }]
    }
  ]
};

const PROMOTION_EXAMS = {
  EXAM_CHUNIN: {
    title: "Esame di Promozione Chunin: La Torre Centrale",
    biome: "temple",
    client: "Commissione Esaminatrice del Villaggio",
    difficultyStars: 3,
    rewardMult: 1.4,
    startLocation: "🌲 Cancello della Foresta della Morte — Decine di squadre osservano la recinzione metallica prima del segnale di via.",
    stages: [
      {
        type: "dialogue",
        location: "🗼 Ingresso della Torre Centrale",
        desc: "Un esaminatore speciale sbarra il portone della Torre con un rotolo aperto.",
        npcName: "Esaminatore Tokubetsu",
        npcOpening: "«Un Chunin non è solo forza bruta: è giudizio e lucidità. Dimostrami perché meriti il grado!»",
        npcTopics: {
          ask: "«Dovrai affrontare un esaminatore completo capace di usare tecniche avanzate.»",
          persuade: "«Risposta lucida e ben argomentata! Partirai con un vantaggio tattico nell'arena (-3 Difesa)!»",
          threaten: "«L'arroganza è il primo nemico di un caposquadra. Preparati!»"
        }
      }
    ],
    combatLocation: "⚔️ Arena Principale della Torre",
    enemies: [{ name: "Esaminatore Chunin", role: "Ibrido", gx: 9, gy: 2 }]
  },
  EXAM_JONIN: {
    title: "Prova di Promozione Jonin: Squadra d'Assalto",
    biome: "temple",
    client: "Ufficio del Kage",
    difficultyStars: 4,
    rewardMult: 1.5,
    startLocation: "🏯 Terrazza del Palazzo del Kage — Il vento soffia forte mentre ricevi l'incarico per la promozione a Jonin.",
    stages: [
      {
        type: "dialogue",
        location: "⛰️ Campo d'Addestramento n. 7",
        desc: "Due veterani ti attendono in formazione al centro del campo.",
        npcName: "Comandante della Guardia",
        npcOpening: "«Un Jonin guida i compagni contro squadre coordinate. Come intendi rompere la loro formazione?»",
        npcTopics: {
          ask: "«Lavorano in coppia usando elementi e arti diverse.»",
          persuade: "«Ottima lettura tattica! Avrai l'iniziativa sul campo (-3 Difesa ai nemici)!»",
          threaten: "«Vedremo se i tuoi fatti valgono quanto le tue parole!»"
        }
      }
    ],
    combatLocation: "🏟️ Arena dei Veterani",
    enemies: [{ name: "Veterano d'Élite", gx: 9, gy: 1 }, { name: "Specialista d'Élite", gx: 10, gy: 4 }]
  },
  EXAM_KAGE: {
    title: "Prova Suprema del Kage: Duello dei Leggendari",
    biome: "temple",
    client: "Consiglio degli Anziani & Feudatario",
    difficultyStars: 5,
    rewardMult: 1.8,
    startLocation: "👑 Sala del Consiglio — I rappresentanti di tutto il paese osservano il tuo giuramento.",
    stages: [
      {
        type: "dialogue",
        location: "⛩️ Santuario della Roccia",
        desc: "Il Maestro Supremo del Villaggio ti attende immobile davanti all'altare.",
        npcName: "Maestro Anziano del Villaggio",
        npcOpening: "«Per proteggere il villaggio serve una volontà incrollabile. Dimmi cosa significa per te essere Kage!»",
        npcTopics: {
          ask: "«Non userò alcuna pietà: metterò alla prova ogni tua difesa.»",
          persuade: "«La tua visione illumina il futuro del villaggio. Combatteremo con onore (-4 Difesa)!»",
          threaten: "«Allora dimostra la tua forza sul campo!»"
        }
      }
    ],
    combatLocation: "🔥 Valle della Prova Suprema",
    enemies: [{ name: "Maestro Supremo del Villaggio", role: "Ibrido", gx: 9, gy: 2 }]
  }
};

function buildScaledEnemy(baseEnemy, targetLvl, countInEncounter) {
  const roles = ['Taijutser', 'Ninjutser', 'Genjutser', 'Ibrido'];
  const elements = ['Fuoco', 'Acqua', 'Vento', 'Terra', 'Fulmine'];
  const role = baseEnemy.role || roles[Math.floor(Math.random() * roles.length)];
  const element = baseEnemy.element || elements[Math.floor(Math.random() * elements.length)];

  const namePrefixes = {
    Taijutser: ['Spadaccino Errante', 'Lottatore Brutale', 'Predone dei Confini', 'Assassino Silenzioso'],
    Ninjutser: ['Invocatore Elementale', 'Manipolatore del Chakra', 'Evocatore Solitario', 'Mago Shinobi'],
    Genjutser: ['Illusionista d’Ombra', 'Tessitore di Miraggi', 'Ingannatore Mentale', 'Spettro delle Nebbie'],
    Ibrido: ['Nukenin Veterano', 'Sicario del Libro Bingo', 'Cacciatore di Taglie', 'Comandante Rinnegato']
  };
  const randTitle = namePrefixes[role][Math.floor(Math.random() * namePrefixes[role].length)];
  const finalName = baseEnemy.name || `${randTitle} (${element})`;

  let cos = 4, mnd = 4, tai = 4, nin = 4, gen = 4, agi = 4;
  const statPoints = 10 + (targetLvl * 3);
  for (let i = 0; i < statPoints; i++) {
    const r = Math.random();
    if (role === 'Taijutser') {
      if (r < 0.36) tai++;
      else if (r < 0.62) agi++;
      else if (r < 0.85) cos++;
      else mnd++;
    } else if (role === 'Ninjutser') {
      if (r < 0.42) nin++;
      else if (r < 0.68) mnd++;
      else if (r < 0.86) agi++;
      else cos++;
    } else if (role === 'Genjutser') {
      if (r < 0.42) gen++;
      else if (r < 0.68) mnd++;
      else if (r < 0.86) agi++;
      else cos++;
    } else {
      if (r < 0.22) tai++;
      else if (r < 0.44) nin++;
      else if (r < 0.62) gen++;
      else if (r < 0.80) agi++;
      else if (r < 0.90) cos++;
      else mnd++;
    }
  }

  const validArmors = (typeof ARMOR_CATALOG !== 'undefined')
    ? ARMOR_CATALOG.filter(a => (a.minLvl || 1) <= targetLvl)
    : [{ name: 'Tuta Base', defBonus: 0, speedBonus: 0 }];
  const chosenArmor = validArmors[Math.floor(Math.random() * validArmors.length)];

  const validWeapons = (typeof WEAPON_CATALOG !== 'undefined')
    ? WEAPON_CATALOG.filter(w => (w.minLvl || 1) <= targetLvl)
    : [];
  const chosenWeapon = (validWeapons.length > 0 && (role === 'Taijutser' || role === 'Ibrido' || Math.random() < 0.65))
    ? validWeapons[Math.floor(Math.random() * validWeapons.length)]
    : null;

  const allBasic = (typeof BASIC_JUTSUS !== 'undefined') ? BASIC_JUTSUS : [];
  const allElem = (typeof ELEMENT_JUTSUS !== 'undefined') ? ELEMENT_JUTSUS.filter(j => j.reqElement === element) : [];
  const poolJutsus = [...allBasic, ...allElem].filter(j => j.minLvl <= targetLvl && j.id !== 'bunshin');
  const enemyJutsus = poolJutsus.filter(j => {
    if (role === 'Taijutser') return j.type === 'tai' || j.category === 'buff';
    if (role === 'Ninjutser') return j.type === 'nin';
    if (role === 'Genjutser') return j.type === 'gen' || j.category === 'debuff';
    return true;
  });

  const soloMult = countInEncounter > 1 ? 0.78 : 1.0;
  const maxHp = Math.round((65 + (cos * 14) + ((targetLvl - 1) * 12)) * soloMult);
  const maxChakra = 60 + (mnd * 12) + ((targetLvl - 1) * 12);
  const mod = (v) => Math.floor(((v || 5) - 4) / 2);

  return {
    name: `${finalName} [Liv.${targetLvl}]`,
    role,
    level: targetLvl,
    element,
    gx: baseEnemy.gx || 9,
    gy: baseEnemy.gy || 2,
    hp: maxHp,
    maxHp,
    chakra: maxChakra,
    maxChakra,
    cos, mnd, tai, nin, gen, agi,
    armor: chosenArmor,
    weapon: chosenWeapon,
    jutsus: enemyJutsus,
    speed: 8 + (mod(agi) * 2) + (chosenArmor.speedBonus || 0),
    defTai: 10 + mod(agi) + Math.floor(mod(cos) / 2) + (chosenArmor.defBonus || 0),
    defNin: 10 + mod(agi) + Math.floor(mod(mnd) / 2) + (chosenArmor.defBonus || 0),
    defGen: 10 + mod(mnd) + Math.floor(mod(gen) / 2),
    atk: Math.round((10 + targetLvl * 3 + (chosenWeapon ? chosenWeapon.dmg * 0.6 : 0)) * (countInEncounter > 1 ? 0.85 : 1.0))
  };
}

function generateMapObstacles() {
  const obs = [];
  const candidates = [
    { x: 4, y: 2, icon: '🌲' }, { x: 4, y: 7, icon: '🧱' },
    { x: 6, y: 4, icon: '🧱' }, { x: 6, y: 8, icon: '🌲' },
    { x: 8, y: 1, icon: '🧱' }, { x: 8, y: 5, icon: '🌲' }, { x: 8, y: 8, icon: '🧱' },
    { x: 10, y: 3, icon: '🌲' }, { x: 10, y: 6, icon: '🧱' },
    { x: 12, y: 2, icon: '🧱' }, { x: 12, y: 7, icon: '🌲' }
  ];
  candidates.forEach(c => { if (Math.random() < 0.65) obs.push(c); });
  return obs;
}

function pickRandomMissionData(rankKey, partyMaxLvl = 1) {
    if (typeof ACADEMY_LESSONS !== 'undefined' && ACADEMY_LESSONS[rankKey]) {
    const chosen = JSON.parse(JSON.stringify(ACADEMY_LESSONS[rankKey]));
    chosen.obstacles = [];
    chosen.enemies = chosen.enemies.map(e => buildScaledEnemy(e, 1, 1));
    return chosen;
  }

  const rule = MISSION_RANK_RULES[rankKey] || MISSION_RANK_RULES.D;
  const clampedLvl = Math.max(rule.minLvl, Math.min(rule.maxLvl, partyMaxLvl));

  let chosen;
  if (PROMOTION_EXAMS[rankKey]) {
    chosen = JSON.parse(JSON.stringify(PROMOTION_EXAMS[rankKey]));
  } else {
    const list = MISSION_TEMPLATES[rankKey] || MISSION_TEMPLATES.D;
    chosen = JSON.parse(JSON.stringify(list[Math.floor(Math.random() * list.length)]));
  }

  const biomes = ['forest', 'river', 'desert', 'temple'];
  chosen.biome = chosen.biome || (rankKey.startsWith('EXAM') ? 'temple' : biomes[Math.floor(Math.random() * biomes.length)]);

  const baseRewards = {
    D: { ryo: 95, exp: 65 },
    C: { ryo: 190, exp: 130 },
    B: { ryo: 390, exp: 260 },
    A: { ryo: 780, exp: 520 },
    S: { ryo: 1600, exp: 1250 },
    EXAM_CHUNIN: { ryo: 280, exp: 180 },
    EXAM_JONIN: { ryo: 550, exp: 340 },
    EXAM_KAGE: { ryo: 1200, exp: 750 }
  };
  const base = baseRewards[rankKey] || { ryo: 95, exp: 65 };
  const lvlFactor = 1 + ((clampedLvl - rule.minLvl) * 0.08);
  const diffFactor = chosen.rewardMult || 1.0;
  const variance = 0.88 + (Math.random() * 0.24);

  chosen.rewardRyo = Math.round(base.ryo * lvlFactor * diffFactor * variance);
  chosen.rewardExp = Math.round(base.exp * lvlFactor * diffFactor * variance);
  chosen.scaledLevel = clampedLvl;
  chosen.nextRank = rule.nextRank || null;
  chosen.obstacles = generateMapObstacles();
  chosen.enemies = chosen.enemies.map((e, idx) => {
    const scaled = buildScaledEnemy(e, clampedLvl, chosen.enemies.length);
    scaled.gx = idx === 0 ? 13 : 14;
    scaled.gy = idx === 0 ? 3 : 6;
    return scaled;
  });
  return chosen;
}
