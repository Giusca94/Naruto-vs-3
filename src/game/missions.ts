import { ARMOR_CATALOG, WEAPON_CATALOG } from './items';
import { BASIC_JUTSUS, ELEMENT_JUTSUS } from './jutsus';
import { CELL_METERS, buildResistsFromStats, clampPct, getBaseMoveCells } from './rules';
import type {
  ElementName,
  Enemy,
  EnemyRole,
  GridPos,
  MissionData,
  MissionEnemySeed,
  MissionStage,
  RankName,
} from './types';

export interface MissionRankRule {
  minLvl: number;
  maxLvl: number;
  reqRank: RankName;
  nextRank?: RankName;
  label: string;
}

export const MISSION_RANK_RULES: Record<string, MissionRankRule> = {
  D: { minLvl: 1, maxLvl: 4, reqRank: 'Genin', label: 'Grado D (Liv. 1-4)' },
  C: { minLvl: 3, maxLvl: 7, reqRank: 'Genin', label: 'Grado C (Liv. 3-7)' },
  B: { minLvl: 5, maxLvl: 10, reqRank: 'Chunin', label: 'Grado B (Chunin, Liv. 5-10)' },
  A: { minLvl: 10, maxLvl: 14, reqRank: 'Jonin', label: 'Grado A (Jonin, Liv. 10-14)' },
  S: { minLvl: 15, maxLvl: 20, reqRank: 'Kage', label: 'Grado S (Kage, Liv. 15-20)' },
  EXAM_CHUNIN: { minLvl: 5, maxLvl: 6, reqRank: 'Genin', nextRank: 'Chunin', label: 'Esame Chunin (Liv. 5+)' },
  EXAM_JONIN: { minLvl: 10, maxLvl: 11, reqRank: 'Chunin', nextRank: 'Jonin', label: 'Prova Jonin (Liv. 10+)' },
  EXAM_KAGE: { minLvl: 15, maxLvl: 16, reqRank: 'Jonin', nextRank: 'Kage', label: 'Prova Suprema Kage (Liv. 15+)' },
};

interface MissionTemplate {
  title: string;
  biome: string;
  client: string;
  difficultyStars: number;
  rewardMult?: number;
  rewardRyo?: number;
  rewardExp?: number;
  lessonStep?: number;
  freeJutsus?: string[];
  freeComp?: string;
  bonusStatPoint?: number;
  startLocation: string;
  stages: MissionStage[];
  combatLocation: string;
  enemies: MissionEnemySeed[];
}

export const ACADEMY_LESSONS: Record<string, MissionTemplate> = {
  ACADEMY_1: {
    title: 'Accademia Lezione 1: Le Tre Tecniche Base (Sanshin no Jutsu)',
    biome: 'forest',
    client: 'Maestro Iruka Umino (Accademia Ninja)',
    difficultyStars: 1,
    rewardRyo: 35,
    rewardExp: 50,
    freeJutsus: ['kawarimi', 'henge'],
    lessonStep: 1,
    startLocation: "Aula Principale dell'Accademia — Il Maestro Iruka è alla cattedra con tre pergamene aperte davanti alla lavagna.",
    stages: [
      {
        type: 'dialogue',
        location: 'Spiegazione dei Sigilli — Cattedra del Maestro Iruka',
        desc: 'Iruka mostra lentamente i movimenti delle mani davanti a te affinché tu possa memorizzarli.',
        npcName: 'Maestro Iruka',
        npcOpening:
          '«Ascolta bene, oggi impariamo i sigilli delle tre tecniche fondamentali: 1) Per la Moltiplicazione (Bunshin) si usa il sigillo della Pecora; 2) Per la Sostituzione (Kawarimi) si concatenano Pecora → Cinghiale → Toro → Cane → Serpente per scambiarsi al volo con un tronco; 3) Per la Trasformazione (Henge) si chiude con Cane → Cinghiale → Pecora. È tutto chiaro?»',
        npcTopics: {
          ask: '«Perfetto, passiamo alla prova pratica!»',
          persuade: '«Perfetto, passiamo alla prova pratica!»',
          threaten: '«Perfetto, passiamo alla prova pratica!»',
        },
      },
      {
        type: 'skill_check',
        location: "Cortile d'Esercitazione — Pratica di Trasformazione e Sostituzione",
        desc: 'Iruka batte le mani: «Esegui i sigilli che ti ho mostrato: trasformati (Henge) e poi usa la Sostituzione (Kawarimi) appena lancio questo kunai di legno!»',
        stat: 'agi',
        statLabel: 'Agilità (Esecuzione dei Sigilli)',
        dc: 9,
        successText:
          'Esegui la sequenza Pecora → Cinghiale → Toro → Cane → Serpente senza esitazioni! Al tuo posto resta solo un tronco avvolto dal fumo bianco.',
        failText:
          'La trasformazione riesce bene, mentre nello scambio esiti di un istante: «Buon inizio! Ora proviamo in un breve duello dimostrativo!»',
      },
    ],
    combatLocation: "Cortile dell'Accademia — Duello Dimostrativo col Clone",
    enemies: [{ name: 'Clone Illusorio del Maestro Iruka', role: 'Taijutser', element: 'Vento' }],
  },
  ACADEMY_2: {
    title: 'Accademia Lezione 2: Controllo del Chakra & Shurikenjutsu',
    biome: 'forest',
    client: 'Istruttore di Controllo Chakra (Accademia Ninja)',
    difficultyStars: 1,
    rewardRyo: 55,
    rewardExp: 65,
    freeJutsus: ['water_walk'],
    freeComp: 'comp_thrown',
    lessonStep: 2,
    startLocation: "Vasca d'Addestramento dell'Accademia — L'istruttore cammina serenamente sulla superficie dell'acqua.",
    stages: [
      {
        type: 'dialogue',
        location: 'Spiegazione del Flusso Costante — Bordo della Vasca',
        desc: "L'istruttore mostra come il chakra sotto la pianta dei piedi crea un sottile cuscinetto stabile.",
        npcName: "Istruttore d'Accademia",
        npcOpening:
          "«Per camminare sull'acqua (Suimen Hokō) si usa il sigillo della Tigre per rilasciare il chakra in modo regolare sotto le piante. Lo stesso principio vale quando infondi chakra su un Kunai prima di lanciarlo. È tutto chiaro?»",
        npcTopics: {
          ask: '«Perfetto, passiamo alla prova pratica!»',
          persuade: '«Perfetto, passiamo alla prova pratica!»',
          threaten: '«Perfetto, passiamo alla prova pratica!»',
        },
      },
      {
        type: 'skill_check',
        location: "Bersagli sull'Acqua — Esercizio di Equilibrio e Lancio",
        desc: "Forma il sigillo della Tigre, sali sulla superficie dell'acqua e lancia i Kunai contro i tre bersagli oscillanti.",
        stat: 'mnd',
        statLabel: 'Bukijutsu (Controllo del Chakra & Mira)',
        dc: 10,
        successText: "Resti saldo sull'acqua e centri tutti e tre i bersagli al centro!",
        failText: "Un piede affonda fino alla caviglia mentre lanci, ma recuperi subito l'equilibrio.",
      },
    ],
    combatLocation: "Cortile dell'Accademia — Esercitazione di Tiro",
    enemies: [{ name: 'Istruttore di Shurikenjutsu', role: 'Ibrido', element: 'Terra' }],
  },
  ACADEMY_3: {
    title: 'Accademia Lezione 3: Esame Finale & Liberazione (Kai)',
    biome: 'forest',
    client: "Commissione d'Esame dell'Accademia Ninja",
    difficultyStars: 2,
    rewardRyo: 85,
    rewardExp: 85,
    freeJutsus: ['kai'],
    bonusStatPoint: 1,
    lessonStep: 3,
    startLocation: "Aula d'Esame Finale — Il Maestro Esaminatore illustra l'ultima tecnica obbligatoria per il diploma.",
    stages: [
      {
        type: 'dialogue',
        location: "Spiegazione della Liberazione — Aula d'Esame",
        desc: 'Il Maestro mostra il Sigillo della Tigre spiegato nei dettagli.',
        npcName: 'Maestro Esaminatore',
        npcOpening:
          "«Un Genjutsu altera il flusso del chakra nei nervi cranici per ingannare i sensi. Quando ti accorgi di un'anomalia, ferma il chakra, unisci le mani nel Sigillo della Tigre e rilascia un'onda improvvisa gridando: KAI! È tutto chiaro?»",
        npcTopics: {
          ask: '«Perfetto, passiamo alla prova pratica!»',
          persuade: '«Perfetto, passiamo alla prova pratica!»',
          threaten: '«Perfetto, passiamo alla prova pratica!»',
        },
      },
      {
        type: 'skill_check',
        location: 'Prova Pratica — Rottura del Genjutsu con Kai',
        desc: "L'aula si avvolge in una nebbia illusoria: chiudi gli occhi, forma il Sigillo della Tigre e grida «KAI!».",
        stat: 'gen',
        statLabel: 'Genjutsu (Liberazione Kai)',
        dc: 10,
        successText: "«KAI!» — L'onda di chakra dissipa all'istante l'illusione! Il Maestro annuisce soddisfatto!",
        failText: "Impieghi un paio di secondi a stabilizzare il flusso, ma riesci comunque a spezzare l'illusione!",
      },
    ],
    combatLocation: "Cortile dell'Accademia — Duello di Diploma",
    enemies: [{ name: 'Maestro Esaminatore', role: 'Ibrido', element: 'Fuoco' }],
  },
};

export const MISSION_TEMPLATES: Record<string, MissionTemplate[]> = {
  D: [
    {
      title: "L'Ombra sulla Carovana del Tè",
      biome: 'forest',
      client: 'Gilda dei Mercanti del Paese del Tè',
      difficultyStars: 2,
      rewardMult: 1.15,
      startLocation: 'Ufficio Assegnazione Missioni — Una carovana carica di erbe medicinali rare è scomparsa lungo la Vecchia Strada Commerciale.',
      stages: [
        {
          type: 'dialogue',
          location: 'Locanda del Vecchio Mulino — Crocevia Commerciale',
          desc: "Dietro il bancone di legno scheggiato, l'oste Goro asciuga lentamente un boccale lanciando occhiate nervose verso la porta del retro.",
          npcName: 'Locandiere Goro',
          npcOpening: '«Un altro ninja del villaggio? Non ho visto nessuna carovana con lo stemma della Gilda, e meno domande fai, più a lungo resti intero.»',
          npcTopics: {
            ask: '«Ieri sera al tramonto due uomini con coprifronti sfregiati hanno comprato razioni per tre giorni e hanno parlato di un magazzino nella Gola dei Corvi.»',
            persuade: '«Vedo che il Villaggio prende sul serio la sicurezza... Il loro capo ha una vecchia ferita alla spalla destra (-2 Difesa). Passa dal sentiero alto!»',
            threaten: "«Metti giù quell'arma! Sono nella Gola dei Corvi a est del mulino, ma ora avrai già messo in allarme le loro vedette!»",
          },
        },
        {
          type: 'skill_check',
          location: 'Sentiero Rialzato della Gola dei Corvi',
          desc: 'In basso, tra gli alberi contorti, scorgi il bagliore di un fuoco da campo e una sentinella appoggiata a un tronco.',
          stat: 'agi',
          statLabel: 'Agilità (Infiltrazione Silenziosa)',
          dc: 12,
          successText: "Scivoli lungo le rocce come un'ombra silenziosa e piombi sulla sentinella prima che possa reagire (-20 HP iniziali al nemico)!",
          failText: 'Un appiglio di terriccio cede sotto il tuo stivale! I banditi scattano subito in assetto da battaglia.',
          stealthDamage: 20,
        },
      ],
      combatLocation: 'Radura Accampamento nella Gola dei Corvi',
      enemies: [{ role: 'Taijutser' }],
    },
    {
      title: 'Intrigo al Porto Fluviale di Kawa',
      biome: 'river',
      client: 'Capitano della Guardia Fluviale',
      difficultyStars: 3,
      rewardMult: 1.4,
      startLocation: 'Molo di Partenza sul Grande Fiume — Da settimane qualcuno sottrae armi e rotoli cifrati dai magazzini doganali nella nebbia.',
      stages: [
        {
          type: 'dialogue',
          location: 'Taverna del Pescatore Guercio — Quartiere Portuale',
          desc: "Al tavolo d'angolo siede Taro, un vecchio barcaiolo che conosce ogni movimento notturno lungo i canali.",
          npcName: 'Barcaiolo Taro',
          npcOpening: '«La nebbia sul fiume inghiotte molte cose stanotte, giovane shinobi. Cosa ti porta nel quartiere più marcio del porto?»',
          npcTopics: {
            ask: '«Stanotte una chiatta senza lanterne ha attraccato al Magazzino 4 con a bordo due ninja rinnegati.»',
            persuade: '«Prendi la chiave della passerella sopraelevata del Magazzino 4: potrai colpirli quando hanno la guardia abbassata (-2 Difesa)!»',
            threaten: '«Tieni a freno la lingua! I contrabbandieri sono al Magazzino 4, ma hanno vedette su ogni tetto!»',
          },
        },
        {
          type: 'skill_check',
          location: 'Passerella Sospesa sui Canali Nebbiosi',
          desc: "L'umidità densa e i vapori chimici scaricati dalle concerie rendono l'aria pesante mentre ti avvicini al Magazzino 4.",
          stat: 'cos',
          statLabel: 'Vitalità (Resistenza ai Vapori)',
          dc: 13,
          successText: "Controlli il respiro e reggi senza alcuna fatica l'aria gelida e satura di vapori chimici!",
          failText: 'I vapori irritanti ti fanno tossire prima dello scontro (-15 HP).',
        },
      ],
      combatLocation: 'Navata Centrale del Magazzino 4',
      enemies: [{ role: 'Taijutser' }, { role: 'Ninjutser' }],
    },
  ],
  C: [
    {
      title: 'Ombre nella Gola di Pietra',
      biome: 'desert',
      client: 'Carovana del Paese del Vento',
      difficultyStars: 3,
      rewardMult: 1.3,
      startLocation: 'Avamposto Roccioso — Una carovana mercante è bloccata nella gola da una frana provocata con arte della Terra.',
      stages: [
        {
          type: 'dialogue',
          location: 'Campo Base della Carovana',
          desc: 'Il capocarovana Baki osserva le creste rocciose dove brillano riflessi metallici.',
          npcName: 'Capocarovana Baki',
          npcOpening: '«Quei disertori chiedono tutto il nostro carico per lasciarci passare. Come intendi muoverti?»',
          npcTopics: {
            ask: '«Il loro capo usa tecniche di Fuoco e ha un compagno esperto di illusioni.»',
            persuade: '«Ecco la mappa dei cunicoli laterali: potrai aggirarli senza farti vedere (-2 Difesa)!»',
            threaten: '«Fai pure di testa tua, ma sono appostati sulle rocce!»',
          },
        },
      ],
      combatLocation: 'Canyon delle Rovine Antiche',
      enemies: [{ role: 'Ninjutser', element: 'Fuoco' }, { role: 'Genjutser' }],
    },
  ],
  B: [
    {
      title: 'Caccia al Covo dei Nukenin',
      biome: 'river',
      client: 'Comando Chunin',
      difficultyStars: 4,
      rewardMult: 1.4,
      startLocation: 'Confine della Valle Nebbiosa — Una squadra di disertori ha stabilito un rifugio in un santuario semi-sommerso.',
      stages: [
        {
          type: 'skill_check',
          location: "Sigillo d'Ingresso del Santuario",
          desc: 'Una barriera di chakra elettrico sbarra il portone principale.',
          stat: 'nin',
          statLabel: 'Ninjutsu (Analisi Chakra)',
          dc: 14,
          successText: 'Sciogli il flusso del sigillo ed entri indisturbato!',
          failText: 'La barriera ti respinge con una scossa prima di cedere (-15 HP).',
        },
      ],
      combatLocation: 'Santuario Sommerso',
      enemies: [
        { role: 'Taijutser', element: 'Fulmine' },
        { role: 'Ninjutser', element: 'Acqua' },
      ],
    },
  ],
  A: [
    {
      title: "Intercettazione dell'Élite",
      biome: 'temple',
      client: 'Ufficio del Kage',
      difficultyStars: 5,
      rewardMult: 1.5,
      startLocation: 'Fortezza di Confine — Due sicari di alto rango stanno trasportando informazioni riservate verso il confine.',
      stages: [
        {
          type: 'skill_check',
          location: 'Mura Esterne del Tempio',
          desc: 'Le sentinelle pattugliano le tettoie con visuale incrociata.',
          stat: 'agi',
          statLabel: 'Agilità (Infiltrazione)',
          dc: 16,
          successText: "Superi le guardie come un'ombra fino al cortile centrale!",
          failText: "Vieni individuato dall'alto e attaccato subito!",
        },
      ],
      combatLocation: 'Cortile del Tempio Cremisi',
      enemies: [
        { name: 'Comandante Nukenin', role: 'Ibrido', element: 'Fuoco' },
        { role: 'Genjutser', element: 'Fulmine' },
      ],
    },
  ],
  S: [
    {
      title: "Minaccia Livello Kage: L'Erede del Cataclisma",
      biome: 'temple',
      client: 'Vertice Straordinario dei Cinque Kage',
      difficultyStars: 5,
      rewardMult: 1.6,
      startLocation: 'Torre del Kage — Un ninja leggendario al vertice del Libro Bingo sta concentrando un chakra colossale nella Valle della Fine.',
      stages: [
        {
          type: 'skill_check',
          location: 'Tempesta Magnetica del Cratere',
          desc: "Mentre scendi verso il fondo della valle, scariche di chakra puro e onde d'urto investono l'intero pendio.",
          stat: 'cos',
          statLabel: 'Vitalità (Volontà & Resistenza Suprema)',
          dc: 18,
          successText: 'Avanzi indomito attraverso la tempesta di chakra senza subire nemmeno un graffio!',
          failText: 'La pressione schiacciante ti ferisce prima ancora che il duello abbia inizio (-35 HP).',
        },
      ],
      combatLocation: 'Altare della Valle della Fine',
      enemies: [{ name: 'Ninja Leggendario del Libro Bingo', role: 'Ibrido', element: 'Fulmine' }],
    },
  ],
};

export const PROMOTION_EXAMS: Record<string, MissionTemplate> = {
  EXAM_CHUNIN: {
    title: 'Esame di Promozione Chunin: La Torre Centrale',
    biome: 'temple',
    client: 'Commissione Esaminatrice del Villaggio',
    difficultyStars: 3,
    rewardMult: 1.4,
    startLocation: 'Cancello della Foresta della Morte — Decine di squadre osservano la recinzione metallica prima del segnale di via.',
    stages: [
      {
        type: 'dialogue',
        location: 'Ingresso della Torre Centrale',
        desc: 'Un esaminatore speciale sbarra il portone della Torre con un rotolo aperto.',
        npcName: 'Esaminatore Tokubetsu',
        npcOpening: '«Un Chunin non è solo forza bruta: è giudizio e lucidità. Dimostrami perché meriti il grado!»',
        npcTopics: {
          ask: '«Dovrai affrontare un esaminatore completo capace di usare tecniche avanzate.»',
          persuade: "«Risposta lucida e ben argomentata! Partirai con un vantaggio tattico nell'arena (-2 Difesa)!»",
          threaten: "«L'arroganza è il primo nemico di un caposquadra. Preparati!»",
        },
      },
    ],
    combatLocation: 'Arena Principale della Torre',
    enemies: [{ name: 'Esaminatore Chunin', role: 'Ibrido' }],
  },
  EXAM_JONIN: {
    title: "Prova di Promozione Jonin: Squadra d'Assalto",
    biome: 'temple',
    client: 'Ufficio del Kage',
    difficultyStars: 4,
    rewardMult: 1.5,
    startLocation: 'Terrazza del Palazzo del Kage — Il vento soffia forte mentre ricevi l’incarico per la promozione a Jonin.',
    stages: [
      {
        type: 'dialogue',
        location: "Campo d'Addestramento n. 7",
        desc: 'Due veterani ti attendono in formazione al centro del campo.',
        npcName: 'Comandante della Guardia',
        npcOpening: '«Un Jonin guida i compagni contro squadre coordinate. Come intendi rompere la loro formazione?»',
        npcTopics: {
          ask: '«Lavorano in coppia usando elementi e arti diverse.»',
          persuade: "«Ottima lettura tattica! Avrai l'iniziativa sul campo (-2 Difesa ai nemici)!»",
          threaten: '«Vedremo se i tuoi fatti valgono quanto le tue parole!»',
        },
      },
    ],
    combatLocation: 'Arena dei Veterani',
    enemies: [
      { name: "Veterano d'Élite", role: 'Taijutser' },
      { name: "Specialista d'Élite", role: 'Ninjutser' },
    ],
  },
  EXAM_KAGE: {
    title: 'Prova Suprema del Kage: Duello dei Leggendari',
    biome: 'temple',
    client: 'Consiglio degli Anziani & Feudatario',
    difficultyStars: 5,
    rewardMult: 1.8,
    startLocation: 'Sala del Consiglio — I rappresentanti di tutto il paese osservano il tuo giuramento.',
    stages: [
      {
        type: 'dialogue',
        location: 'Santuario della Roccia',
        desc: "Il Maestro Supremo del Villaggio ti attende immobile davanti all'altare.",
        npcName: 'Maestro Anziano del Villaggio',
        npcOpening: '«Per proteggere il villaggio serve una volontà incrollabile. Dimmi cosa significa per te essere Kage!»',
        npcTopics: {
          ask: '«Non userò alcuna pietà: metterò alla prova ogni tua difesa.»',
          persuade: '«La tua visione illumina il futuro del villaggio. Combatteremo con onore (-2 Difesa)!»',
          threaten: '«Allora dimostra la tua forza sul campo!»',
        },
      },
    ],
    combatLocation: 'Valle della Prova Suprema',
    enemies: [{ name: 'Maestro Supremo del Villaggio', role: 'Ibrido' }],
  },
};

export function buildScaledEnemy(
  seed: MissionEnemySeed,
  idx: number,
  targetLvl: number,
  countInEncounter: number,
  spawnPos: GridPos
): Enemy {
  const roles: EnemyRole[] = ['Taijutser', 'Ninjutser', 'Genjutser', 'Ibrido'];
  const elements: ElementName[] = ['Fuoco', 'Acqua', 'Vento', 'Terra', 'Fulmine'];
  const role: EnemyRole = seed.role || roles[Math.floor(Math.random() * roles.length)];
  const element: ElementName = seed.element || elements[Math.floor(Math.random() * elements.length)];

  const namePrefixes: Record<EnemyRole, string[]> = {
    Taijutser: ['Spadaccino Errante', 'Lottatore Brutale', 'Predone dei Confini', 'Assassino Silenzioso'],
    Ninjutser: ['Invocatore Elementale', 'Manipolatore del Chakra', 'Evocatore Solitario', 'Mago Shinobi'],
    Genjutser: ["Illusionista d'Ombra", 'Tessitore di Miraggi', 'Ingannatore Mentale', 'Spettro delle Nebbie'],
    Ibrido: ['Nukenin Veterano', 'Sicario del Libro Bingo', 'Cacciatore di Taglie', 'Comandante Rinnegato'],
  };
  const randTitle = namePrefixes[role][Math.floor(Math.random() * namePrefixes[role].length)];
  const finalName = seed.name || `${randTitle} (${element})`;

  let cos = 4;
  let mnd = 4;
  let tai = 4;
  let nin = 4;
  let gen = 4;
  let agi = 4;
  const statPoints = 10 + targetLvl * 3;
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
      else if (r < 0.8) agi++;
      else if (r < 0.9) cos++;
      else mnd++;
    }
  }

  const validArmors = ARMOR_CATALOG.filter((a) => a.minLvl <= targetLvl);
  const chosenArmor = validArmors[Math.floor(Math.random() * validArmors.length)] || ARMOR_CATALOG[0];

  const validWeapons = WEAPON_CATALOG.filter((w) => w.minLvl <= targetLvl);
  const chosenWeapon =
    validWeapons.length > 0 && (role === 'Taijutser' || role === 'Ibrido' || Math.random() < 0.65)
      ? validWeapons[Math.floor(Math.random() * validWeapons.length)]
      : null;

  const poolJutsus = [
    ...BASIC_JUTSUS,
    ...ELEMENT_JUTSUS.filter((j) => j.reqElement === element),
  ].filter((j) => j.minLvl <= targetLvl && j.id !== 'bunshin' && !j.utility);

  const enemyJutsus = poolJutsus.filter((j) => {
    if (role === 'Taijutser') return j.type === 'tai' || j.category === 'buff';
    if (role === 'Ninjutser') return j.type === 'nin';
    if (role === 'Genjutser') return j.type === 'gen' || j.category === 'debuff';
    return true;
  });

  const soloMult = countInEncounter > 1 ? 0.72 : 1.0;
  const maxHp = Math.round((95 + cos * 2 + (targetLvl - 1) * 10) * soloMult);
  const maxChakra = 100 + (nin + gen) * 2 + (targetLvl - 1) * 4;
  const armorDefPct = (chosenArmor.defBonus || 0) * 5;
  const armorElemRes = (chosenArmor.defBonus || 0) * 3;
  const enResists = buildResistsFromStats({ cos, mnd, agi, tai, nin, gen }, armorElemRes, undefined, [element]);
  const enAffinities = {
    Fuoco: element === 'Fuoco' ? 15 : 0,
    Acqua: element === 'Acqua' ? 15 : 0,
    Terra: element === 'Terra' ? 15 : 0,
    Fulmine: element === 'Fulmine' ? 15 : 0,
    Vento: element === 'Vento' ? 15 : 0,
  };

  return {
    id: `enemy_${idx + 1}`,
    name: `${finalName} [Lv.${targetLvl}]`,
    role,
    level: targetLvl,
    element,
    gx: spawnPos.x,
    gy: spawnPos.y,
    spawnPos: { ...spawnPos },
    lastPath: [],
    hp: maxHp,
    maxHp,
    chakra: maxChakra,
    maxChakra,
    cos,
    mnd,
    tai,
    nin,
    gen,
    agi,
    armor: {
      name: chosenArmor.name,
      defBonus: chosenArmor.defBonus,
      speedBonus: chosenArmor.speedBonus,
    },
    weapon: chosenWeapon,
    jutsus: enemyJutsus,
    cooldowns: {},
    kunaiAmmo: 2,
    speed: getBaseMoveCells(agi, chosenArmor.speedBonus || 0) * CELL_METERS,
    physDefPct: clampPct(armorDefPct),
    resists: enResists,
    affinities: enAffinities,
    mentalRes: Math.round(gen * 2 + (chosenArmor.defBonus || 0) * 2),
    tackle: Math.round(tai * 1.5),
    dodge: Math.round(agi * 1.5),
    critPct: clampPct(Math.round(5 + agi * 1.5), 75),
    initiative: Math.round(agi * 4 + gen),
    atk: Math.round((8 + (targetLvl - 1) * 1.4 + (chosenWeapon ? chosenWeapon.dmg * 0.4 : 0)) * (countInEncounter > 1 ? 0.85 : 1.0)),
    paLeft: 6,
    pmLeft: getBaseMoveCells(agi, chosenArmor.speedBonus || 0),
    apLossTakenThisTurn: 0,
    pmLossTakenThisTurn: 0,
  };
}

export function buildMissionData(
  rankKey: string,
  playerLvl: number,
  pickSpawnPositions: (count: number) => GridPos[]
): MissionData {
  if (ACADEMY_LESSONS[rankKey]) {
    const t = ACADEMY_LESSONS[rankKey];
    const spawns = pickSpawnPositions(t.enemies.length);
    return {
      rankKey,
      title: t.title,
      biome: t.biome,
      client: t.client,
      difficultyStars: t.difficultyStars,
      rewardRyo: t.rewardRyo || 35,
      rewardExp: t.rewardExp || 50,
      scaledLevel: 1,
      lessonStep: t.lessonStep,
      freeJutsus: t.freeJutsus ? [...t.freeJutsus] : undefined,
      freeComp: t.freeComp,
      bonusStatPoint: t.bonusStatPoint,
      startLocation: t.startLocation,
      stages: t.stages.map((s) => ({ ...s, npcTopics: s.npcTopics ? { ...s.npcTopics } : undefined })),
      combatLocation: t.combatLocation,
      enemies: t.enemies.map((e, idx) => buildScaledEnemy(e, idx, 1, t.enemies.length, spawns[idx])),
    };
  }

  const rule = MISSION_RANK_RULES[rankKey] || MISSION_RANK_RULES.D;
  const clampedLvl = Math.max(rule.minLvl, Math.min(rule.maxLvl, playerLvl));

  const template = PROMOTION_EXAMS[rankKey]
    ? PROMOTION_EXAMS[rankKey]
    : (MISSION_TEMPLATES[rankKey] || MISSION_TEMPLATES.D)[
        Math.floor(Math.random() * (MISSION_TEMPLATES[rankKey] || MISSION_TEMPLATES.D).length)
      ];

  const baseRewards: Record<string, { ryo: number; exp: number }> = {
    D: { ryo: 95, exp: 65 },
    C: { ryo: 190, exp: 130 },
    B: { ryo: 390, exp: 260 },
    A: { ryo: 780, exp: 520 },
    S: { ryo: 1600, exp: 1250 },
    EXAM_CHUNIN: { ryo: 280, exp: 180 },
    EXAM_JONIN: { ryo: 550, exp: 340 },
    EXAM_KAGE: { ryo: 1200, exp: 750 },
  };
  const base = baseRewards[rankKey] || { ryo: 95, exp: 65 };
  const lvlFactor = 1 + (clampedLvl - rule.minLvl) * 0.08;
  const diffFactor = template.rewardMult || 1.0;
  const variance = 0.88 + Math.random() * 0.24;
  const spawns = pickSpawnPositions(template.enemies.length);

  return {
    rankKey,
    title: template.title,
    biome: template.biome,
    client: template.client,
    difficultyStars: template.difficultyStars,
    rewardMult: template.rewardMult,
    rewardRyo: Math.round(base.ryo * lvlFactor * diffFactor * variance),
    rewardExp: Math.round(base.exp * lvlFactor * diffFactor * variance),
    scaledLevel: clampedLvl,
    nextRank: rule.nextRank || null,
    startLocation: template.startLocation,
    stages: template.stages.map((s) => ({ ...s, npcTopics: s.npcTopics ? { ...s.npcTopics } : undefined })),
    combatLocation: template.combatLocation,
    enemies: template.enemies.map((e, idx) =>
      buildScaledEnemy(e, idx, clampedLvl, template.enemies.length, spawns[idx])
    ),
  };
}
