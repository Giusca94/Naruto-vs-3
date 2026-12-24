const CLANS_BY_VILLAGE = {
  "Foglia (Konoha)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "uchiha", name: "Clan Uchiha (Sharingan)", lockedElement: "Fuoco", bonus: { nin: 2, gen: 2 } },
    { id: "hyuga", name: "Clan Hyuga (Byakugan)", bonus: { tai: 2, agi: 2 } },
    { id: "senju", name: "Clan Senju (Arte del Legno)", lockedElement: "Terra e Acqua (Mokuton)", bonus: { cos: 2, nin: 2 } },
    { id: "uzumaki", name: "Clan Uzumaki (Sigilli & Vitalità)", lockedElement: "Vento", bonus: { cos: 3, mnd: 1 } },
    { id: "nara", name: "Clan Nara (Controllo Ombre)", bonus: { mnd: 2, gen: 2 } },
    { id: "akimichi", name: "Clan Akimichi (Espansione)", bonus: { cos: 2, tai: 2 } },
    { id: "yamanaka", name: "Clan Yamanaka (Controllo Mente)", bonus: { mnd: 2, gen: 2 } },
    { id: "inuzuka", name: "Clan Inuzuka (Zanne & Compagno)", bonus: { agi: 2, tai: 2 } },
    { id: "aburame", name: "Clan Aburame (Insetti Kikaichu)", bonus: { mnd: 2, nin: 2 } }
  ],
  "Sabbia (Suna)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "sabaku", name: "Stirpe del Kazekage (Sabbia)", lockedElement: "Vento e Terra (Jiton)", bonus: { nin: 3, mnd: 1 } },
    { id: "marionettista", name: "Brigata dei Marionettisti", bonus: { mnd: 2, gen: 2 } }
  ],
  "Nebbia (Kiri)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "yuki", name: "Clan Yuki (Arte del Ghiaccio)", lockedElement: "Acqua e Vento (Hyoton)", bonus: { nin: 2, agi: 2 } },
    { id: "terumi", name: "Stirpe Terumi (Arte della Lava)", lockedElement: "Fuoco e Terra (Yoton)", bonus: { nin: 3, cos: 1 } },
    { id: "hozuki", name: "Clan Hozuki (Idrificazione)", lockedElement: "Acqua", bonus: { agi: 2, nin: 2 } },
    { id: "kaguya", name: "Clan Kaguya (Ossa Letali)", bonus: { cos: 2, tai: 2 } }
  ],
  "Nuvola (Kumo)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "yotsuki", name: "Clan Yotsuki (Armatura Fulmine)", lockedElement: "Fulmine", bonus: { tai: 2, agi: 2 } },
    { id: "chinoike", name: "Clan Chinoike (Ketsuryugan)", bonus: { gen: 3, mnd: 1 } }
  ],
  "Roccia (Iwa)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "bakuton", name: "Corpo Esplosivo (Bakuton)", lockedElement: "Terra e Fulmine (Bakuton)", bonus: { nin: 3, agi: 1 } },
    { id: "kamizuru", name: "Clan Kamizuru (Api Guerriere)", lockedElement: "Terra", bonus: { nin: 2, gen: 2 } }
  ],
  "Pioggia (Ame)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "salamandra", name: "Seguaci della Salamandra (Veleni)", lockedElement: "Acqua", bonus: { cos: 2, nin: 2 } }
  ],
  "Suono (Oto)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "jugo", name: "Stirpe del Segno Maledetto", bonus: { cos: 2, tai: 2 } },
    { id: "fuma_oto", name: "Clan Fuma (Trappole & Lame)", bonus: { agi: 2, gen: 2 } }
  ],
  "Cascata (Taki)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "taki_hero", name: "Custodi dell'Acqua dell'Eroe", lockedElement: "Acqua", bonus: { nin: 2, cos: 2 } }
  ],
  "Erba (Kusa)": [
    { id: "none", name: "Nessun Clan (Shinobi Comune)", bonus: { cos: 1, mnd: 1, agi: 1, tai: 1 } },
    { id: "kusa_heal", name: "Stirpe Guaritrice di Kusa", bonus: { cos: 2, mnd: 2 } }
  ]
};

const CLAN_SKILL_TREES = [
  { id: "uc_1", reqClan: "uchiha", minLvl: 2, costRyo: 160, chakra: 18, category: "buff", concentration: true, duration: 3, bonusStat: "speedAndHit", bonusVal: 3, type: "gen", range: "Personale (0m)", targets: "Sé stesso", name: "Sharingan (1-2 Tomoe): Lettura Movimenti", formulaText: "Concentrazione: +3 Mira e Velocità (3 round)", calc: () => 0, desc: "Attiva la ruota ipnotica nell'iride per anticipare ogni contrazione muscolare dell'avversario." },
  { id: "uc_2", reqClan: "uchiha", reqJutsu: "uc_1", minLvl: 4, costRyo: 340, chakra: 28, category: "debuff", statusId: "immobilized", saveStat: "mnd", duration: 2, type: "gen", range: "Medio (14m)", targets: "Singolo", name: "Sharingan (3 Tomoe): Illusione Demoniaca", formulaText: "Immobile (0m mov., nessuna azione, 2 round • TS Mente)", calc: () => 0, desc: "Incrocia lo sguardo del bersaglio per bloccarne il sistema nervoso in un incubo istantaneo." },
  { id: "uc_3", reqClan: "uchiha", reqJutsu: "uc_2", cd: 4, minLvl: 8, costRyo: 780, chakra: 55, category: "damage", statusChance: "burned", saveStat: "cos", duration: 2, type: "nin", range: "Lungo (22m)", targets: "Multi-bersaglio (Area)", name: "Mangekyō: Fiamme Nere (Amaterasu)", formulaText: "48 + (Ninjutsu × 3) + (Genjutsu × 2) + Ustionato", calc: (s) => Math.round(48 + s.nin * 3 + s.gen * 2), desc: "Incendia il punto focalizzato dall'occhio con fiamme nere inestinguibili (12 danni/turno)." },
  { id: "uc_4", reqClan: "uchiha", reqJutsu: "uc_3", cd: 3, minLvl: 11, costRyo: 1250, chakra: 65, category: "reaction", duration: 1, bonusStat: "defAll", bonusVal: 3, type: "nin", range: "Personale (0m)", targets: "Sé stesso", name: "Susanoo: Armatura Eterea", formulaText: "Reazione: +3 a tutte le Difese (1 round, Ricarica 3)", calc: () => 0, desc: "Materializza attorno a sé la gabbia toracica e le braccia spirituali del guerriero colossale." },

  { id: "hy_1", reqClan: "hyuga", minLvl: 2, costRyo: 160, chakra: 18, category: "buff", concentration: true, duration: 3, bonusStat: "hit", bonusVal: 3, type: "tai", range: "Personale (0m)", targets: "Sé stesso", name: "Byakugan: Vista a 360 Gradi", formulaText: "Concentrazione: +3 Mira (3 round)", calc: () => 0, desc: "Dilata le vene attorno alle tempie per vedere attraverso gli ostacoli e individuare i punti di fuga." },
  { id: "hy_2", reqClan: "hyuga", reqJutsu: "hy_1", minLvl: 4, costRyo: 340, chakra: 26, category: "damage", statusChance: "exposed", saveStat: "cos", duration: 2, type: "tai", range: "Contatto (2m)", targets: "Singolo", name: "Pugno Gentile: 64 Chiusure (Hakke)", formulaText: "26 + (Taijutsu × 2.8) + (Agilità × 1.5) + Vulnerabile", calc: (s) => Math.round(26 + s.tai * 2.8 + s.agi * 1.5), desc: "Colpisce con precisione chirurgica sessantaquattro punti di fuga rendendo il nemico Vulnerabile." },
  { id: "hy_3", reqClan: "hyuga", reqJutsu: "hy_2", cd: 3, minLvl: 7, costRyo: 680, chakra: 38, category: "reaction", duration: 1, bonusStat: "defAll", bonusVal: 3, type: "tai", range: "Personale (0m)", targets: "Sé stesso", name: "Rotazione Suprema (Hakkesho Kaiten)", formulaText: "Reazione: +3 a tutte le Difese (1 round, Ricarica 3)", calc: () => 0, desc: "Emette chakra da tutti i pori ruotando su sé stesso fino a creare una cupola impenetrabile." },
  { id: "hy_4", reqClan: "hyuga", reqJutsu: "hy_3", cd: 4, minLvl: 10, costRyo: 1150, chakra: 60, category: "damage", type: "tai", range: "Medio (12m)", targets: "Singolo", name: "Palmo d'Aria del Vuoto (Hakke Kusho)", formulaText: "54 + (Taijutsu × 3.8)", calc: (s) => Math.round(54 + s.tai * 3.8), desc: "Scaglia un'onda d'urto compressa di chakra puro dal palmo della mano colpendo a distanza." },

  { id: "se_1", reqClan: "senju", minLvl: 2, costRyo: 170, chakra: 20, category: "debuff", statusId: "immobilized", saveStat: "cos", duration: 2, type: "nin", range: "Medio (14m)", targets: "Singolo", name: "Mokuton: Prigione dei Pilastri di Legno", formulaText: "Immobile (0m mov., nessuna azione, 2 round • TS Cos)", calc: () => 0, desc: "Fa emergere dal terreno robuste travi di legno vivo che bloccano completamente il bersaglio." },
  { id: "se_2", reqClan: "senju", reqJutsu: "se_1", cd: 3, minLvl: 6, costRyo: 540, chakra: 38, category: "damage", type: "nin", range: "Lungo (20m)", targets: "Multi-bersaglio (Area)", name: "Mokuton: Nascita della Foresta Rigogliosa", formulaText: "38 + (Ninjutsu × 3.4)", calc: (s) => Math.round(38 + s.nin * 3.4), desc: "Trasforma il campo di battaglia in una fitta selva di radici gigantesche che travolgono i nemici." },

  { id: "yu_1", reqClan: "yuki", minLvl: 2, costRyo: 170, chakra: 20, category: "damage", statusChance: "slowed", saveStat: "cos", duration: 2, type: "nin", range: "Medio (14m)", targets: "Multi-bersaglio (Area)", name: "Hyoton: Pioggia di Aghi di Ghiaccio", formulaText: "20 + (Ninjutsu × 2.5) + Rallentato", calc: (s) => Math.round(20 + s.nin * 2.5), desc: "Condensa l'umidità circostante in centinaia di spilli di ghiaccio che rallentano i bersagli." },
  { id: "yu_2", reqClan: "yuki", reqJutsu: "yu_1", cd: 3, minLvl: 6, costRyo: 560, chakra: 42, category: "damage", type: "nin", range: "Medio (16m)", targets: "Multi-bersaglio (Area)", name: "Hyoton: Specchi Diabolici di Ghiaccio", formulaText: "42 + (Ninjutsu × 3.2) + (Agilità × 2)", calc: (s) => Math.round(42 + s.nin * 3.2 + s.agi * 2), desc: "Circonda i nemici con lastre riflettenti di ghiaccio eterno attaccando da ogni angolazione." },

  { id: "na_1", reqClan: "nara", minLvl: 2, costRyo: 160, chakra: 22, category: "debuff", statusId: "immobilized", selfStatusId: "immobilized", saveStat: "cos", maintenance: true, upkeepChakra: 8, dotDmg: 0, duration: 3, cd: 3, type: "gen", range: "Medio (14m)", targets: "Multi-bersaglio (Area)", name: "Tecnica del Controllo dell'Ombra", formulaText: "Mantenimento (8 CP/t, max 3r): Nemici Immobili (TS Cos) • Utilizzatore Immobile (può usare Strangolamento)", calc: () => 0, desc: "Cuce la propria ombra a quella dei nemici rendendoli Immobili (0 danni). L'utilizzatore resta Immobile ma può usare Strangolamento dell'Ombra." },
  { id: "na_2", reqClan: "nara", reqJutsu: "na_1", cd: 3, minLvl: 5, costRyo: 420, chakra: 34, category: "damage", type: "gen", range: "Medio (14m)", targets: "Singolo", name: "Strangolamento dell'Ombra", formulaText: "34 + (Genjutsu × 3.2)", calc: (s) => Math.round(34 + s.gen * 3.2), desc: "Solleva dall'ombra artigli oscuri tangibili che risalgono il corpo del nemico stritolandolo." },

  { id: "ya_1", reqClan: "yamanaka", minLvl: 2, costRyo: 160, chakra: 22, category: "debuff", statusId: "immobilized", saveStat: "mnd", duration: 2, type: "gen", range: "Medio (14m)", targets: "Singolo", name: "Capovolgimento Spirituale (Shintenshin)", formulaText: "Immobile (0m mov., nessuna azione, 2 round • TS Mente)", calc: () => 0, desc: "Lancia la propria coscienza lungo una linea retta dentro la mente del nemico bloccandone i movimenti." },
  { id: "ya_2", reqClan: "yamanaka", reqJutsu: "ya_1", cd: 3, minLvl: 5, costRyo: 430, chakra: 36, category: "damage", statusChance: "blinded", saveStat: "mnd", duration: 2, type: "gen", range: "Medio (16m)", targets: "Multi-bersaglio (Area)", name: "Distruzione della Mente (Shinranshin)", formulaText: "34 + (Genjutsu × 3.2) + Accecato", calc: (s) => Math.round(34 + s.gen * 3.2), desc: "Invia un impulso psichico ad ampio raggio che manda in cortocircuito il sistema nervoso dei nemici." },

  { id: "ak_1", reqClan: "akimichi", minLvl: 2, costRyo: 160, chakra: 22, category: "damage", type: "tai", range: "Ravvicinato (6m)", targets: "Multi-bersaglio (Area)", name: "Proiettile Umano Travolgente", formulaText: "22 + (Taijutsu × 2.8)", calc: (s) => Math.round(22 + s.tai * 2.8), desc: "Espande istantaneamente la massa corporea ruotando come un macigno inarrestabile." },
  { id: "in_1", reqClan: "inuzuka", minLvl: 2, costRyo: 160, chakra: 20, category: "damage", type: "agi", range: "Medio (10m)", targets: "Singolo", name: "Zanne Concatenanti (Gatsuga)", formulaText: "20 + (Taijutsu × 2) + (Agilità × 2.5)", calc: (s) => Math.round(20 + s.tai * 2 + s.agi * 2.5), desc: "Scatta in sincronia con il proprio compagno animale creando un doppio vortice perforante." },
  { id: "ab_1", reqClan: "aburame", minLvl: 2, costRyo: 170, chakra: 24, category: "debuff", statusId: "blinded", saveStat: "cos", duration: 3, type: "nin", range: "Medio (14m)", targets: "Multi-bersaglio (Area)", name: "Sciame Parassita Kikaichu", formulaText: "Accecato (-3 Tiro, portata max 4m, 3 round • TS Cos)", calc: () => 0, desc: "Libera migliaia di insetti distruttori che avvolgono i nemici oscurando la vista e la gittata." },
  { id: "uz_1", reqClan: "uzumaki", minLvl: 3, costRyo: 260, chakra: 34, category: "debuff", statusId: "immobilized", saveStat: "cos", duration: 2, type: "nin", range: "Medio (14m)", targets: "Multi-bersaglio (Area)", name: "Catene di Sigillo Adamantino", formulaText: "Immobile (0m mov., nessuna azione, 2 round • TS Cos)", calc: () => 0, desc: "Proietta dalla schiena catene dorate di chakra puro capaci di immobilizzare anche un cercoterio." },

  { id: "sa_1", reqClan: "sabaku", minLvl: 2, costRyo: 170, chakra: 24, category: "reaction", duration: 1, cd: 3, bonusStat: "defAll", bonusVal: 3, type: "nin", range: "Personale (0m)", targets: "Sé stesso", name: "Scudo di Sabbia Automatico", formulaText: "Reazione: +3 a tutte le Difese (1 round, Ricarica 3)", calc: () => 0, desc: "La sabbia intrisa di chakra si solleva autonomamente intercettando i colpi diretti al corpo." },
  { id: "sa_2", reqClan: "sabaku", reqJutsu: "sa_1", cd: 3, minLvl: 6, costRyo: 540, chakra: 38, category: "damage", type: "nin", range: "Lungo (20m)", targets: "Multi-bersaglio (Area)", name: "Funerale del Deserto (Sabaku Soso)", formulaText: "38 + (Ninjutsu × 3.4)", calc: (s) => Math.round(38 + s.nin * 3.4), desc: "Avvolge i nemici in una bara di sabbia compatta facendola implodere con pressione schiacciante." },
  { id: "ma_1", reqClan: "marionettista", minLvl: 2, costRyo: 165, chakra: 20, category: "damage", type: "gen", range: "Medio (14m)", targets: "Singolo", name: "Danza dei Fili di Chakra: Raffica Nascosta", formulaText: "20 + (Genjutsu × 2.5) + (Mente × 1.5)", calc: (s) => Math.round(20 + s.gen * 2.5 + s.mnd * 1.5), desc: "Manovra con fili invisibili una marionetta armata di lame avvelenate e meccanismi a scatto." },
  { id: "te_1", reqClan: "terumi", minLvl: 3, costRyo: 280, chakra: 30, category: "damage", statusChance: "burned", saveStat: "cos", duration: 2, type: "nin", range: "Medio (16m)", targets: "Multi-bersaglio (Area)", name: "Yoton: Torrente di Lava", formulaText: "32 + (Ninjutsu × 3.2) + Ustionato", calc: (s) => Math.round(32 + s.nin * 3.2), desc: "Espelle un fiotto incandescente di pietra fusa che scioglie ogni armatura e ustiona." },

  { id: "ho_1", reqClan: "hozuki", minLvl: 2, costRyo: 170, chakra: 20, category: "reaction", duration: 1, cd: 3, bonusStat: "defTai", bonusVal: 3, type: "nin", range: "Personale (0m)", targets: "Sé stesso", name: "Tecnica dell'Idrificazione", formulaText: "Reazione: +3 Difesa Fisica (1 round, Ricarica 3)", calc: () => 0, desc: "Trasforma i tessuti del corpo in acqua liquida lasciando passare attraverso le lame nemiche." },
  { id: "ka_1", reqClan: "kaguya", minLvl: 2, costRyo: 170, chakra: 22, category: "damage", type: "tai", range: "Contatto (2m)", targets: "Singolo", name: "Danza della Camelia (Lame d'Osso)", formulaText: "24 + (Taijutsu × 3.2)", calc: (s) => Math.round(24 + s.tai * 3.2), desc: "Estrae dal proprio scheletro una spada d'osso compatta eseguendo fendenti fulminei." },

  { id: "yo_1", reqClan: "yotsuki", minLvl: 3, costRyo: 260, chakra: 26, category: "buff", concentration: true, duration: 3, bonusStat: "speedAndHit", bonusVal: 3, type: "tai", range: "Personale (0m)", targets: "Sé stesso", name: "Armatura di Chakra Fulmineo", formulaText: "Concentrazione: +3 Velocità e Mira (3 round)", calc: () => 0, desc: "Avvolge il corpo in scariche elettriche che stimolano i riflessi nervosi a livelli sovrumani." },
  { id: "ch_1", reqClan: "chinoike", minLvl: 3, costRyo: 260, chakra: 26, category: "debuff", statusId: "immobilized", saveStat: "mnd", duration: 2, type: "gen", range: "Medio (14m)", targets: "Singolo", name: "Ketsuryugan: Prigione di Sangue", formulaText: "Immobile (0m mov., nessuna azione, 2 round • TS Mente)", calc: () => 0, desc: "Illusione oculare cremisi che paralizza la volontà del bersaglio al minimo contatto visivo." },

  { id: "ba_1", reqClan: "bakuton", minLvl: 3, costRyo: 280, chakra: 32, category: "damage", type: "nin", range: "Lungo (20m)", targets: "Multi-bersaglio (Area)", name: "Bakuton: Mine d'Argilla Esplosive", formulaText: "34 + (Ninjutsu × 3.3)", calc: (s) => Math.round(34 + s.nin * 3.3), desc: "Impasta chakra esplosivo in sculture d'argilla facendole detonare a comando." },
  { id: "km_1", reqClan: "kamizuru", minLvl: 2, costRyo: 165, chakra: 22, category: "debuff", statusId: "blinded", saveStat: "cos", duration: 2, type: "nin", range: "Medio (14m)", targets: "Multi-bersaglio (Area)", name: "Tecnica delle Mille Api (Hachi Senbon)", formulaText: "Accecato (-3 Tiro, portata max 4m, 2 round • TS Cos)", calc: () => 0, desc: "Richiama uno sciame di api giganti che oscurano il cielo e riducono la gittata nemica." },

  { id: "sl_1", reqClan: "salamandra", minLvl: 2, costRyo: 175, chakra: 24, category: "damage", statusChance: "burned", saveStat: "cos", duration: 2, type: "nin", range: "Medio (14m)", targets: "Multi-bersaglio (Area)", name: "Nube Tossica della Salamandra", formulaText: "22 + (Ninjutsu × 2.6) + Avvelenato (12 danni/t)", calc: (s) => Math.round(22 + s.nin * 2.6), desc: "Esala una nebbia violacea velenosa che corrode i polmoni infliggendo danni continui." },
  { id: "ju_1", reqClan: "jugo", minLvl: 3, costRyo: 270, chakra: 30, category: "damage", type: "tai", range: "Medio (12m)", targets: "Multi-bersaglio (Area)", name: "Cannone del Segno Maledetto", formulaText: "30 + (Taijutsu × 3) + Ninjutsu", calc: (s) => Math.round(30 + s.tai * 3 + s.nin), desc: "Muta il braccio in un propulsore organico liberando un raggio concentrato di energia naturale." },
  { id: "fu_1", reqClan: "fuma_oto", minLvl: 2, costRyo: 165, chakra: 20, category: "damage", type: "agi", range: "Lungo (18m)", targets: "Singolo", name: "Danza dell'Ombra Shuriken Fuma", formulaText: "20 + (Agilità × 2.8) + (Genjutsu × 1.5)", calc: (s) => Math.round(20 + s.agi * 2.8 + s.gen * 1.5), desc: "Lancia due shuriken giganteschi sovrapposti nascondendo il secondo nell'ombra del primo." },
  { id: "ta_1", reqClan: "taki_hero", minLvl: 3, costRyo: 270, chakra: 32, category: "buff", concentration: true, duration: 3, bonusStat: "speedAndHit", bonusVal: 3, type: "nin", range: "Personale (0m)", targets: "Sé stesso", name: "Acqua dell'Eroe (Rilascio Chakra)", formulaText: "Concentrazione: +3 Velocità e Mira (3 round)", calc: () => 0, desc: "Moltiplica temporaneamente la riserva di chakra del corpo potenziando ogni movimento." },
  { id: "ku_1", reqClan: "kusa_heal", minLvl: 2, costRyo: 170, chakra: 24, category: "reaction", duration: 1, cd: 3, bonusStat: "defAll", bonusVal: 3, type: "nin", range: "Personale (0m)", targets: "Sé stesso", name: "Rigenerazione Erbacea", formulaText: "Reazione: +3 a tutte le Difese (1 round, Ricarica 3)", calc: () => 0, desc: "Avvolge le ferite in un manto di chakra vitale che chiude istantaneamente i tagli." }
];

function applyClanElementLock() {
  const village = document.getElementById('ninja-village')?.value || 'Foglia (Konoha)';
  const clanId = document.getElementById('ninja-clan')?.value || 'none';
  const elSelect = document.getElementById('ninja-element');
  if (!elSelect) return;

  const list = CLANS_BY_VILLAGE[village] || new Array();
  const clan = list.find(c => c.id === clanId);
  Array.from(elSelect.options).forEach(o => { if (o.dataset.locked === '1') o.remove(); });

  if (clan && clan.lockedElement) {
    const opt = document.createElement('option');
    opt.value = clan.lockedElement;
    opt.innerText = `🔒 ${clan.lockedElement} (Innato)`;
    opt.dataset.locked = '1';
    elSelect.appendChild(opt);
    elSelect.value = clan.lockedElement;
    elSelect.disabled = true;
  } else {
    elSelect.disabled = false;
    elSelect.selectedIndex = 0;
  }
}

function getAvailableJutsusForPlayer(p) {
  const elStr = (p && p.element) || "";
  const clan = (p && p.clanId) || "none";
  const basic = (typeof BASIC_JUTSUS !== 'undefined') ? BASIC_JUTSUS : new Array();
  const elem = (typeof ELEMENT_JUTSUS !== 'undefined') ? ELEMENT_JUTSUS.filter(j => elStr.includes(j.reqElement)) : new Array();
  const clanSkills = CLAN_SKILL_TREES.filter(j => j.reqClan === clan);
  return [...basic, ...elem, ...clanSkills].sort((a, b) => (a.minLvl || 1) - (b.minLvl || 1));
}

function getJutsuCooldown(j) {
  if (j.cd !== undefined) return j.cd;
  if (j.cooldown !== undefined) return j.cooldown;
  if (j.category === 'reaction') return 3;
  if (j.minLvl >= 6) return 3;
  if (j.minLvl >= 3 || j.category === 'debuff') return 2;
  if (j.category === 'buff') return 1;
  return 0;
}

function getJutsuStats(j, playerObj) {
  const mastery = (playerObj?.jutsuLevels && playerObj.jutsuLevels[j.id]) || 1;
  const effStats = (typeof getEffectiveStats === 'function' && playerObj)
    ? getEffectiveStats(playerObj)
    : (playerObj?.stats || { cos: 5, mnd: 5, agi: 5, tai: 5, nin: 5, gen: 5 });

  let baseAvgDmg = 0;
  if (typeof j.calc === 'function') {
    const rawCalc = j.calc(effStats);
    const typeMult = j.type === 'tai' ? 0.85 : 1.0;
    baseAvgDmg = Math.round(rawCalc * 0.62 * typeMult);
  } else {
    const statVal = effStats[j.scaleStat] || 5;
    baseAvgDmg = Math.round((j.baseDmg || 0) + (statVal * (j.scaleMult || 1)));
  }

  const dmgMult = mastery >= 5 ? 1.40 : (mastery >= 3 ? 1.20 : 1.0);
  const avgDmg = Math.round(baseAvgDmg * dmgMult);
  const minDmg = Math.max(4, Math.round(avgDmg * 0.85));
  const maxDmg = Math.max(minDmg + 2, Math.round(avgDmg * 1.15));

  const chakraDiscount = mastery >= 4 ? 5 : (mastery >= 2 ? 3 : 0);
  const finalChakra = Math.max(5, j.chakra - chakraDiscount);

  const baseCd = getJutsuCooldown(j);
  const finalCd = mastery >= 5 ? Math.max(0, baseCd - 1) : baseCd;

  const isReaction = (j.category === 'reaction');
  const finalDuration = isReaction ? 1 : ((j.duration || 2) + (mastery >= 3 ? 1 : 0));

  let finalRange = j.range || 'Medio (12m)';
  if (mastery >= 4 && finalRange.includes('m)') && !finalRange.includes('(0m)')) {
    finalRange = finalRange.replace(/\((\d+)m\)/, (_, m) => `(${parseInt(m, 10) + 4}m)`);
  }

  const isInnate = Boolean(j.reqClan);
  const baseEffectPotency = isInnate ? 3 : 2;
  const finalPotency = baseEffectPotency + (mastery >= 5 ? 1 : 0);
  const finalBonusVal = (j.bonusVal || baseEffectPotency) + (mastery >= 5 ? 1 : 0);
  const finalDotDmg = (j.dotDmg !== undefined) ? j.dotDmg : (isInnate ? 12 : 8);

  return {
    mastery,
    isInnate,
    finalDmg: avgDmg,
    minDmg,
    maxDmg,
    finalChakra,
    finalCd,
    finalDuration,
    finalRange,
    finalBonusVal,
    finalPotency,
    finalDotDmg
  };
}
