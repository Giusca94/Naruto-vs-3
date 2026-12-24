window.STATUS_CATALOG = Object.assign(window.STATUS_CATALOG || {}, {
  burned:      { icon: '🔥', name: 'Ustionato', desc: 'Subisce 8 danni/turno (12 se Innata) e -1 ai TS Costituzione/Concentrazione. Non cumulabile.' },
  slowed:      { icon: '🐌', name: 'Rallentato', desc: 'Velocità dimezzata e -2 Difesa Taijutsu (-3 se Innata; -1 extra a Maestria Liv. 5).' },
  paralyzed:   { icon: '⚡', name: 'Paralizzato', desc: '-2 Tiro per Colpire (-3 se Innata), -4m Velocità e non può usare Reazioni.' },
  blinded:     { icon: '🌫️', name: 'Accecato', desc: '-2 Tiro per Colpire (-3 se Innata) e portata massima ridotta a 4m.' },
  immobilized: { icon: '⛓️', name: 'Immobile', desc: 'Movimento 0m e non può usare Azioni. TS Costituzione o Mente ogni turno per liberarsi.' },
  exposed:     { icon: '🎯', name: 'Vulnerabile', desc: 'Difese ridotte di -2 a tutte le Difese (-3 se Innata; -1 extra a Maestria Liv. 5).' }
});

const BASIC_JUTSUS = [
  // TECNICHE BASE DELL'ACCADEMIA
  {
    id: 'bunshin',
    name: 'Moltiplicazione del Corpo (Bunshin)',
    type: 'gen', category: 'reaction', academyLesson: 0, minLvl: 1, costRyo: 0, chakra: 10, cooldown: 2,
    range: 'Personale (0m)', targets: 'Sé stesso', bonusStat: 'defAll', bonusVal: 2, duration: 1,
    formulaText: 'Reazione: +2 a tutte le Difese per 1 round (Ricarica 2)',
    desc: 'Crea copie illusorie intangibili di te stesso per sviare l\'attacco nemico.'
  },
  {
    id: 'kawarimi',
    name: 'Sostituzione del Corpo (Kawarimi)',
    type: 'agi', category: 'reaction', academyLesson: 1, minLvl: 1, costRyo: 50, chakra: 12, cooldown: 2,
    range: 'Personale (0m)', targets: 'Sé stesso', bonusStat: 'defAll', bonusVal: 3, duration: 1,
    formulaText: 'Reazione: +3 a tutte le Difese per 1 round (Ricarica 2)',
    desc: 'Scambia istantaneamente il tuo corpo con un tronco un attimo prima dell\'impatto.'
  },
  {
    id: 'henge',
    name: 'Trasformazione (Henge no Jutsu)',
    type: 'gen', category: 'buff', utility: true, utilityTag: 'deception', utilityBonus: 2,
    academyLesson: 1, minLvl: 1, costRyo: 50, chakra: 10, cooldown: 0,
    range: 'Personale (0m)', targets: 'Sé stesso',
    formulaText: '+2 alle prove d20 di Inganno, Travestimento e Persuasione',
    desc: 'Muta il tuo aspetto per assumere l\'identità di un\'altra persona e superare posti di blocco.'
  },
  {
    id: 'water_walk',
    name: 'Camminata sull\'Acqua (Suimen Hokō)',
    type: 'nin', category: 'buff', utility: true, utilityTag: 'mobility', utilityBonus: 2,
    academyLesson: 2, minLvl: 1, costRyo: 60, chakra: 12, cooldown: 0,
    range: 'Personale (0m)', targets: 'Sé stesso',
    formulaText: '+2 alle prove d20 di Agilità, Scalata e Attraversamento',
    desc: 'Concentra il chakra sotto la pianta dei piedi per camminare sull\'acqua e su superfici verticali.'
  },
  {
    id: 'kai',
    name: 'Liberazione (Kai)',
    type: 'gen', category: 'heal', academyLesson: 3, minLvl: 1, costRyo: 80, chakra: 15, cooldown: 2,
    range: 'Personale (0m)', targets: 'Sé stesso', baseHeal: 5, healStat: 'mnd', healMult: 0.5, cleanse: true,
    formulaText: 'Azione Bonus: Dissolve Genjutsu e tutti gli Status Negativi',
    desc: 'Interrompe bruscamente il flusso del chakra per spezzare illusioni, paralisi e trappole.'
  },

  // RAMO TAIJUTSU (ARTI MARZIALI)
  {
    id: 'konoha_senpu',
    name: 'Vortice della Foglia (Konoha Senpū)',
    type: 'tai', category: 'damage', minLvl: 1, costRyo: 100, chakra: 14, cooldown: 1,
    range: 'Contatto (2m)', targets: 'Singolo', baseDmg: 10, scaleStat: 'tai', scaleMult: 1.7,
    formulaText: '10 + (Taijutsu × 1.7)',
    desc: 'Calcio rotante ad alta velocità che travolge l\'avversario nel combattimento ravvicinato.'
  },
  {
    id: 'tai_goken',
    name: 'Pugno Forte (Gōken)',
    type: 'tai', category: 'damage', reqJutsu: 'konoha_senpu', minLvl: 2, costRyo: 160, chakra: 16, cooldown: 1,
    range: 'Contatto (2m)', targets: 'Singolo', baseDmg: 14, scaleStat: 'tai', scaleMult: 2.0,
    formulaText: '14 + (Taijutsu × 2.0)',
    desc: 'Colpo diretto caricato con tutta la forza fisica per spezzare la guardia nemica.'
  },
  {
    id: 'shishi_rendan',
    name: 'Raffica del Leone (Shishi Rendan)',
    type: 'tai', category: 'damage', reqJutsu: 'tai_goken', minLvl: 4, costRyo: 280, chakra: 24, cooldown: 2,
    range: 'Contatto (2m)', targets: 'Singolo', baseDmg: 18, scaleStat: 'tai', scaleMult: 2.3,
    formulaText: '18 + (Taijutsu × 2.3)',
    desc: 'Combinazione acrobatica di colpi aerei che scaglia il bersaglio violentemente al suolo.'
  },
  {
    id: 'omote_renge',
    name: 'Loto Frontale (Omote Renge)',
    type: 'tai', category: 'damage', reqJutsu: 'shishi_rendan', minLvl: 7, costRyo: 580, chakra: 38, cooldown: 3,
    range: 'Contatto (2m)', targets: 'Singolo', baseDmg: 28, scaleStat: 'tai', scaleMult: 2.8,
    formulaText: '28 + (Taijutsu × 2.8)',
    desc: 'Apre la Prima Porta Interna per avvolgere il nemico nelle bende e schiantarlo in picchiata.'
  },
  {
    id: 'inner_gates',
    name: 'Apertura Porte Interne (Hachimon)',
    type: 'tai', category: 'buff', concentration: true, reqJutsu: 'omote_renge', minLvl: 10, costRyo: 980, chakra: 50, cooldown: 5,
    range: 'Personale (0m)', targets: 'Sé stesso', bonusStat: 'speedAndHit', bonusVal: 2, duration: 3,
    formulaText: 'Concentrazione: +2m Velocità e +2 Tiro per Colpire (3 round)',
    desc: 'Rimuove i limitatori del chakra nel corpo moltiplicando velocità e riflessi.'
  },
  {
    id: 'tai_asakujaku',
    name: 'Sesta Porta: Pavone del Mattino',
    type: 'tai', category: 'damage', reqJutsu: 'inner_gates', minLvl: 13, costRyo: 1500, chakra: 68, cooldown: 4,
    range: 'Medio (14m)', targets: 'Multi-bersaglio (Area)', baseDmg: 42, scaleStat: 'tai', scaleMult: 3.4,
    formulaText: '42 + (Taijutsu × 3.4) ad area',
    desc: 'Scatena una raffica di pugni così veloci da incendiare l\'aria a ventaglio sull\'arena.'
  },
  // RAMO NINJUTSU PURI & EVOCAZIONI
  {
    id: 'kage_bunshin',
    name: 'Moltiplicazione Superiore (Kage Bunshin)',
    type: 'nin', category: 'buff', concentration: true, reqJutsu: 'bunshin', minLvl: 3, costRyo: 250, chakra: 26, cooldown: 3,
    range: 'Personale (0m)', targets: 'Sé stesso', bonusStat: 'hit', bonusVal: 2, duration: 3,
    formulaText: 'Concentrazione: +2 Tiro per Colpire per 3 round',
    desc: 'Materializza cloni solidi reali che coordinano gli attacchi al tuo fianco.'
  },
  {
    id: 'nin_shuriken_bunshin',
    name: 'Moltiplicazione degli Shuriken',
    type: 'nin', category: 'damage', reqJutsu: 'kage_bunshin', minLvl: 4, costRyo: 320, chakra: 24, cooldown: 2,
    range: 'Lungo (18m)', targets: 'Multi-bersaglio (Area)', baseDmg: 16, scaleStat: 'nin', scaleMult: 2.1,
    formulaText: '16 + (Ninjutsu × 2.1) ad area',
    desc: 'Duplica a mezz\'aria un singolo shuriken in una pioggia metallica inarrestabile.'
  },
  {
    id: 'rasengan',
    name: 'Rasengan (Sfera Spirale)',
    type: 'nin', category: 'damage', reqJutsu: 'kage_bunshin', minLvl: 6, costRyo: 620, chakra: 36, cooldown: 2,
    range: 'Contatto (2m)', targets: 'Singolo', baseDmg: 24, scaleStat: 'nin', scaleMult: 2.5,
    formulaText: '24 + (Ninjutsu × 2.5)',
    desc: 'Concentra chakra rotante ad altissima densità nel palmo della mano con impatto devastante.'
  },
  {
    id: 'kuchiyose',
    name: 'Tecnica del Richiamo (Base)',
    type: 'nin', category: 'damage', minLvl: 6, costRyo: 540, chakra: 38, cooldown: 3,
    range: 'Medio (14m)', targets: 'Multi-bersaglio (Area)', baseDmg: 20, scaleStat: 'nin', scaleMult: 2.3,
    formulaText: '20 + (Ninjutsu × 2.3) ad area',
    desc: 'Sigillo di sangue sul terreno per evocare un alleato animale che travolge i nemici.'
  },
  {
    id: 'kuchiyose_gamabunta',
    name: 'Evocazione: Gamabunta',
    type: 'nin', category: 'damage', reqJutsu: 'kuchiyose', minLvl: 9, costRyo: 980, chakra: 55, cooldown: 4,
    range: 'Lungo (22m)', targets: 'Multi-bersaglio (Area)', baseDmg: 34, scaleStat: 'nin', scaleMult: 2.9,
    formulaText: '34 + (Ninjutsu × 2.9) ad area',
    desc: 'Evoca il Boss dei Rospi del Monte Myōboku che abbatte la sua gigantesca lama sull\'arena.'
  },
  {
    id: 'kuchiyose_manda',
    name: 'Evocazione: Manda',
    type: 'nin', category: 'damage', reqJutsu: 'kuchiyose', minLvl: 9, costRyo: 980, chakra: 55, cooldown: 4,
    range: 'Medio (16m)', targets: 'Singolo', baseDmg: 40, scaleStat: 'nin', scaleMult: 3.2,
    formulaText: '40 + (Ninjutsu × 3.2)',
    desc: 'Evoca il colossale serpente della Grotta Ryūchi per stritolare e azzannare il bersaglio.'
  },
  {
    id: 'kuchiyose_katsuyu',
    name: 'Evocazione: Katsuyu',
    type: 'nin', category: 'heal', reqJutsu: 'kuchiyose', minLvl: 9, costRyo: 980, chakra: 52, cooldown: 4,
    range: 'Lungo (20m)', targets: 'Squadra', baseHeal: 48, healStat: 'mnd', healMult: 2.8, cleanse: true,
    formulaText: 'Cura 48 + (Mente × 2.8) HP + Purifica Status',
    desc: 'Evoca la lumaca regina della Foresta Shikkotsu che trasferisce chakra curativo e rimuove ogni malus.'
  },

  // RAMO GENJUTSU (ILLUSIONI)
  {
    id: 'kokohi',
    name: 'Illusione del Falso Ambiente (Kokohi)',
    type: 'gen', category: 'debuff', minLvl: 2, costRyo: 150, chakra: 18, cooldown: 2,
    range: 'Medio (14m)', targets: 'Singolo', statusId: 'blinded', saveStat: 'mnd', duration: 2,
    formulaText: 'Accecato (-2 Tiro, portata max 4m, 2 round • TS Mente)',
    desc: 'Distorce la percezione dello spazio circostante impedendo al nemico di mirare a distanza.'
  },
  {
    id: 'magen_jubaku',
    name: 'Prigione dell\'Albero (Jubaku Satsu)',
    type: 'gen', category: 'debuff', reqJutsu: 'kokohi', minLvl: 5, costRyo: 450, chakra: 30, cooldown: 3,
    range: 'Medio (14m)', targets: 'Singolo', statusId: 'immobilized', saveStat: 'mnd', duration: 2,
    formulaText: 'Immobile (0m mov., nessuna azione, 2 round • TS Mente)',
    desc: 'Intrappola la mente del nemico facendogli credere di essere avvolto dalle radici di un albero.'
  },
  {
    id: 'nehan_shoja',
    name: 'Tempio del Nirvana (Nehan Shōja)',
    type: 'gen', category: 'debuff', reqJutsu: 'magen_jubaku', minLvl: 9, costRyo: 980, chakra: 48, cooldown: 4,
    range: 'Lungo (18m)', targets: 'Multi-bersaglio (Area)', statusId: 'paralyzed', saveStat: 'mnd', duration: 2,
    formulaText: 'Paralizzato (-2 Tiro, no Reazioni, 2 round • TS Mente)',
    desc: 'Una pioggia di piume illusorie addormenta i riflessi degli avversari impedendo ogni reazione.'
  },
  {
    id: 'gen_kokuangyo',
    name: 'Prigione dell\'Oscurità Infinita',
    type: 'gen', category: 'debuff', reqJutsu: 'nehan_shoja', minLvl: 12, costRyo: 1450, chakra: 60, cooldown: 4,
    range: 'Lungo (20m)', targets: 'Multi-bersaglio (Area)', statusId: 'immobilized', saveStat: 'mnd', duration: 2,
    formulaText: 'Immobile su tutti i nemici (2 round • TS Mente)',
    desc: 'Sprofonda il campo visivo dei nemici nel buio assoluto bloccandone ogni movimento e azione.'
  },

  // RAMO ARTI MEDICHE (IRYO-NINJUTSU)
  {
    id: 'iryo_mystic_palm',
    name: 'Palmo Mistico (Shōsen Jutsu)',
    type: 'nin', category: 'heal', minLvl: 1, costRyo: 110, chakra: 20, cooldown: 2,
    range: 'Contatto (4m)', targets: 'Sé stesso o 1 Alleato', baseHeal: 24, healStat: 'mnd', healMult: 2.2,
    formulaText: 'Cura 24 + (Mente × 2.2) HP',
    desc: 'Concentra chakra verde rigenerante sulle ferite per ripristinare subito i Punti Vita.'
  },
  {
    id: 'iryo_cherry_impact',
    name: 'Impatto Fiori di Ciliegio (Ōkashō)',
    type: 'tai', category: 'damage', reqJutsu: 'iryo_mystic_palm', minLvl: 3, costRyo: 260, chakra: 26, cooldown: 2,
    range: 'Contatto (2m)', targets: 'Singolo', baseDmg: 16, scaleStat: 'tai', scaleMult: 2.4,
    formulaText: '16 + (Taijutsu × 2.4)',
    desc: 'Rilascia una scarica esplosiva di chakra concentrato nel pugno: spazza via il bersaglio a mani nude.'
  },
  {
    id: 'iryo_deep_cure',
    name: 'Rigenerazione Cellulare & Antidoto',
    type: 'nin', category: 'heal', reqJutsu: 'iryo_mystic_palm', minLvl: 6, costRyo: 540, chakra: 38, cooldown: 3,
    range: 'Contatto (4m)', targets: 'Sé stesso o 1 Alleato', baseHeal: 52, healStat: 'mnd', healMult: 3.0, cleanse: true,
    formulaText: 'Cura 52 + (Mente × 3.0) HP + Rimuove Status',
    desc: 'Accelera la divisione cellulare curando ferite gravi ed eliminando veleni, ustioni e paralisi.'
  },
  {
    id: 'iryo_byakugo',
    name: 'Sigillo del Centinaio (Byakugō no In)',
    type: 'nin', category: 'buff', concentration: true, reqJutsu: 'iryo_deep_cure', minLvl: 10, costRyo: 1400, chakra: 60, cooldown: 5,
    range: 'Personale (0m)', targets: 'Sé stesso', bonusStat: 'byakugo', bonusVal: 2, duration: 4,
    formulaText: 'Concentrazione: +2 Tiro/Difesa e +20 HP/turno (4 round)',
    desc: 'Libera il rombo sulla fronte ottenendo rigenerazione continua e forza potenziata.'
  },
  {
    id: 'iryo_byakugo_awakened',
    name: 'Arte della Rinascita: Marchi Neri',
    type: 'nin', category: 'buff', concentration: true, reqJutsu: 'iryo_byakugo', minLvl: 15, costRyo: 2800, chakra: 85, cooldown: 6,
    range: 'Personale (0m)', targets: 'Sé stesso', bonusStat: 'byakugo', bonusVal: 3, duration: 4,
    formulaText: 'Concentrazione: +3 Tiro/Difesa e +25 HP/turno (4 round)',
    desc: 'I marchi neri si espandono su tutto il corpo: rigenerazione cellulare istantanea senza sigilli e potenza sovrumana.'
  }
];
