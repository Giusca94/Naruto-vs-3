const ACADEMY_LESSONS = {
  ACADEMY_1: {
    title: "Accademia Lezione 1: Le Tre Tecniche Base (Sanshin no Jutsu)",
    biome: "forest",
    client: "Maestro Iruka Umino (Accademia Ninja)",
    difficultyStars: 1,
    rewardRyo: 35,
    rewardExp: 50,
    freeJutsus: ['kawarimi', 'henge'],
    lessonStep: 1,
    startLocation: "🏫 Aula Principale dell'Accademia — Il Maestro Iruka è alla cattedra con tre pergamene aperte davanti alla lavagna.",
    stages: [
      {
        type: "dialogue",
        location: "📖 Spiegazione dei Sigilli — Cattedra del Maestro Iruka",
        desc: "Iruka mostra lentamente i movimenti delle mani davanti a te affinché tu possa memorizzarli.",
        npcName: "Maestro Iruka",
        npcOpening: "«Ascolta bene, oggi impariamo i sigilli delle tre tecniche fondamentali: 1) Per la Moltiplicazione (Bunshin) si usa il sigillo della Pecora per sdoppiare la propria immagine illusoria; 2) Per la Sostituzione (Kawarimi) si concatenano Pecora → Cinghiale → Toro → Cane → Serpente per scambiarsi al volo con un tronco; 3) Per la Trasformazione (Henge) si chiude con Cane → Cinghiale → Pecora avvolgendo tutto il corpo nel chakra. È tutto chiaro?»",
        npcTopics: {
          ask: "«Perfetto, passiamo alla prova pratica!»",
          persuade: "«Perfetto, passiamo alla prova pratica!»",
          threaten: "«Perfetto, passiamo alla prova pratica!»"
        }
      },
      {
        type: "skill_check",
        location: "🪵 Cortile d'Esercitazione — Pratica di Trasformazione e Sostituzione",
        desc: "Iruka batte le mani: «Ora tocca a te! Esegui i sigilli che ti ho mostrato: trasformati (Henge) per mimetizzarti e poi usa la Sostituzione (Kawarimi) con il tronco appena lancio questo kunai di legno!»",
        stat: "agi",
        statLabel: "🥾 Agilità (Esecuzione dei Sigilli)",
        dc: 9,
        successText: "Esegui la sequenza Pecora → Cinghiale → Toro → Cane → Serpente senza esitazioni! Quando il kunai di legno colpisce il bersaglio, al tuo posto resta solo un tronco con una nuvoletta di fumo bianco.",
        failText: "La trasformazione riesce bene, mentre nello scambio con il tronco esiti di un istante: «Buon inizio! Ora proviamo in un breve duello dimostrativo!»"
      }
    ],
    combatLocation: "🏯 Cortile dell'Accademia — Duello Dimostrativo col Clone",
    enemies: [{ name: "Clone Illusorio del Maestro Iruka", role: "Taijutser", element: "Vento", gx: 9, gy: 4 }]
  },

  ACADEMY_2: {
    title: "Accademia Lezione 2: Controllo del Chakra & Shurikenjutsu",
    biome: "forest",
    client: "Istruttore di Controllo Chakra (Accademia Ninja)",
    difficultyStars: 1,
    rewardRyo: 55,
    rewardExp: 65,
    freeJutsus: ['water_walk'],
    freeComp: 'comp_thrown',
    lessonStep: 2,
    startLocation: "💧 Vasca d'Addestramento dell'Accademia — L'istruttore cammina serenamente sulla superficie dell'acqua.",
    stages: [
      {
        type: "dialogue",
        location: "🌊 Spiegazione del Flusso Costante — Bordo della Vasca",
        desc: "L'istruttore ti mostra come il chakra sotto la pianta dei piedi crea un sottile cuscinetto stabile.",
        npcName: "Istruttore d'Accademia",
        npcOpening: "«Guarda bene i miei piedi: per camminare sui tronchi (Kinobori) o sull'acqua (Suimen Hokō) si usa il sigillo della Tigre per concentrare il chakra e rilasciarlo in modo costante e regolare sotto le piante. Lo stesso principio vale quando infondi chakra su un Kunai prima di lanciarlo per renderlo preciso e letale. È tutto chiaro?»",
        npcTopics: {
          ask: "«Perfetto, passiamo alla prova pratica!»",
          persuade: "«Perfetto, passiamo alla prova pratica!»",
          threaten: "«Perfetto, passiamo alla prova pratica!»"
        }
      },
      {
        type: "skill_check",
        location: "🎯 Bersagli sull'Acqua — Esercizio di Equilibrio e Lancio",
        desc: "Forma il sigillo della Tigre, sali sulla superficie dell'acqua e lancia i Kunai contro i tre bersagli oscillanti.",
        stat: "mnd",
        statLabel: "🧠 Mente (Controllo del Chakra & Mira)",
        dc: 10,
        successText: "Resti perfettamente saldo sull'acqua e centri tutti e tre i bersagli al centro!",
        failText: "Un piede affonda fino alla caviglia mentre lanci, ma recuperi subito l'equilibrio prima di cadere."
      }
    ],
    combatLocation: "🏯 Cortile dell'Accademia — Esercitazione di Tiro",
    enemies: [{ name: "Istruttore di Shurikenjutsu", role: "Ibrido", element: "Terra", gx: 9, gy: 4 }]
  },

  ACADEMY_3: {
    title: "Accademia Lezione 3: Esame Finale & Liberazione (Kai)",
    biome: "forest",
    client: "Commissione d'Esame dell'Accademia Ninja",
    difficultyStars: 2,
    rewardRyo: 85,
    rewardExp: 85,
    freeJutsus: ['kai'],
    bonusStatPoint: 1,
    lessonStep: 3,
    startLocation: "🎓 Aula d'Esame Finale — Il Maestro Esaminatore ti illustra l'ultima tecnica obbligatoria per il diploma.",
    stages: [
      {
        type: "dialogue",
        location: "👁️ Spiegazione della Liberazione — Aula d'Esame",
        desc: "Il Maestro ti mostra il Sigillo della Tigre spiegato nei dettagli.",
        npcName: "Maestro Esaminatore",
        npcOpening: "«Ricorda questa regola d'oro: un Genjutsu non colpisce il corpo, ma altera il flusso del chakra nei tuoi nervi cranici per ingannare i sensi. Quando ti accorgi di un'anomalia, devi fermare completamente il tuo chakra, unire le mani nel Sigillo della Tigre e rilasciare un'onda improvvisa gridando: KAI! È tutto chiaro?»",
        npcTopics: {
          ask: "«Perfetto, passiamo alla prova pratica!»",
          persuade: "«Perfetto, passiamo alla prova pratica!»",
          threaten: "«Perfetto, passiamo alla prova pratica!»"
        }
      },
      {
        type: "skill_check",
        location: "🐯 Prova Pratica — Rottura del Genjutsu con Kai",
        desc: "L'aula si avvolge in una nebbia illusoria: chiudi gli occhi, unisci le mani nel Sigillo della Tigre e grida «KAI!».",
        stat: "gen",
        statLabel: "👁️ Genjutsu (Liberazione Kai)",
        dc: 10,
        successText: "«KAI!» — L'onda di chakra dissipa all'istante l'illusione! Il Maestro Esaminatore annuisce approvato!",
        failText: "Impieghi un paio di secondi a stabilizzare il flusso, ma riesci comunque a spezzare l'illusione!"
      }
    ],
    combatLocation: "🏯 Cortile dell'Accademia — Duello di Diploma",
    enemies: [{ name: "Maestro Esaminatore", role: "Ibrido", element: "Fuoco", gx: 9, gy: 4 }]
  }
};
