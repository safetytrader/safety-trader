// @ts-nocheck
// Libreria delle lavorazioni per i sopralluoghi: riconoscimento dal testo e domande di controllo.
// Ogni domanda: [testo, 'D' sui documenti | 'C' in campo, gravità proposta 1-4, prescrizione, riferimento].
// Le domande sono state controllate una per una: non accorciarle o riscriverle in automatico.

// [domanda, D=documento C=in campo, gravità proposta 1-4, prescrizione, riferimento]
const L = [
  {
    id: "pm",
    n: "Ponteggio: montaggio",
    k: /ponteg/,
    and: /(?<!s)mont|elev|innalz|allest|realizz/,
    q: [
      [
        "Il PiMUS è in cantiere e riguarda proprio questo ponteggio?",
        "D",
        3,
        "Fermare il montaggio e trasmettere il PiMUS specifico del ponteggio in opera.",
        "artt. 134 e 136, All. XXII",
      ],
      [
        "Marca e modello montati coincidono con PiMUS e autorizzazione ministeriale?",
        "C",
        3,
        "Sospendere il montaggio degli elementi non corrispondenti e trasmettere la documentazione del sistema effettivamente in opera.",
        "artt. 131 e 134",
      ],
      [
        "Il montaggio segue il disegno esecutivo (ancoraggi, diagonali, partenze)?",
        "C",
        3,
        "Ripristinare la configurazione del disegno esecutivo oppure aggiornare il disegno prima di proseguire.",
        "artt. 134 e 136",
      ],
      [
        "Se supera 20 m o è fuori schema tipo, c'è il progetto con calcolo firmato?",
        "D",
        3,
        "Trasmettere progetto e calcolo firmati da ingegnere o architetto abilitato prima di proseguire.",
        "art. 133",
      ],
      [
        "Gli addetti indossano l'anticaduta e sono agganciati ai punti previsti dal PiMUS?",
        "C",
        4,
        "Fermare subito gli addetti non agganciati. Riprendere solo con imbracatura in uso e punti di ancoraggio come da PiMUS.",
        "artt. 115 e 136",
      ],
      [
        "Tutti i montatori hanno la formazione ponteggi valida?",
        "D",
        3,
        "Allontanare dal montaggio gli addetti senza attestato valido e trasmettere gli attestati.",
        "art. 136",
      ],
      [
        "Il preposto al montaggio è presente e sorveglia?",
        "C",
        3,
        "Sospendere il montaggio fino alla presenza del preposto indicato nel PiMUS.",
        "art. 136",
      ],
      [
        "L'area sotto è interdetta e le parti non pronte sono segnalate?",
        "C",
        3,
        "Delimitare l'area sottostante e impedire l'accesso alle parti non ultimate.",
        "art. 136",
      ],
    ],
  },
  {
    id: "pu",
    n: "Ponteggio: in uso",
    k: /\b(su|sul|sui|dal|dai|uso|utilizzo)\b[^,.;\n]{0,20}ponteg|ponteg[^,.;\n]*(in uso|utilizz|esistent)/,
    q: [
      [
        "Parapetti, correnti e fermapiede sono completi su tutti i piani?",
        "C",
        4,
        "Interdire i piani incompleti e ripristinare parapetti e fermapiede prima dell'uso.",
        "art. 126, All. XVIII",
      ],
      ["Gli impalcati sono completi e fissati?", "C", 3, "Completare e fissare gli impalcati; interdire i tratti scoperti.", "All. XVIII"],
      [
        "La distanza dalla facciata è entro 20 cm o c'è un parapetto anche verso l'interno?",
        "C",
        3,
        "Ridurre la distanza oppure installare il parapetto interno.",
        "art. 138",
      ],
      [
        "Gli ancoraggi sono presenti come da disegno?",
        "C",
        4,
        "Ripristinare gli ancoraggi mancanti; il tratto resta interdetto fino al ripristino.",
        "art. 134, All. XVIII",
      ],
      ["Sottoponte e mantovana ci sono dove previsti?", "C", 2, "Installare sottoponte e mantovana come da disegno.", "artt. 128 e 129"],
      [
        "Gli accessi ai piani sono sicuri e le botole chiuse?",
        "C",
        2,
        "Ripristinare le scale di accesso e tenere chiuse le botole.",
        "All. XVIII",
      ],
      ["Gli impalcati sono liberi da depositi non ammessi?", "C", 2, "Rimuovere il materiale in deposito dagli impalcati.", "art. 124"],
      [
        "Il controllo dopo vento forte o lunga interruzione è documentato?",
        "D",
        2,
        "Eseguire e trasmettere la verifica del ponteggio firmata dal responsabile.",
        "art. 137",
      ],
    ],
  },
  {
    id: "sc",
    n: "Scavi e movimento terra",
    k: /scav|sbanc|movimento terra|movimentazione terra/,
    q: [
      [
        "Le pareti oltre 1,50 m sono armate, inclinate o giustificate da relazione?",
        "C",
        4,
        "Vietare l'accesso allo scavo fino ad armatura delle pareti o profilatura secondo relazione geotecnica.",
        "artt. 118 e 119",
      ],
      ["Il ciglio è libero da materiali e mezzi?", "C", 3, "Arretrare depositi e mezzi dal ciglio dello scavo.", "art. 120"],
      [
        "Il ciglio è protetto o segnalato contro la caduta?",
        "C",
        3,
        "Installare parapetto o delimitazione arretrata lungo il ciglio.",
        "artt. 118 e 126",
      ],
      ["L'accesso allo scavo è sicuro (scala o rampa)?", "C", 2, "Predisporre scala vincolata o rampa di accesso.", "artt. 113 e 118"],
      [
        "Nessuno lavora nel raggio dell'escavatore?",
        "C",
        4,
        "Fermare il mezzo e allontanare i lavoratori dal campo di azione.",
        "art. 118",
      ],
      [
        "I sottoservizi sono individuati e tracciati?",
        "D",
        3,
        "Sospendere lo scavo nella zona interessata fino al tracciamento dei sottoservizi.",
        "All. XV, PSC",
      ],
      [
        "Il rischio ordigni bellici è chiuso per quest'area?",
        "D",
        3,
        "Non procedere con lo scavo fino all'esito delle verifiche previste dal PSC.",
        "artt. 28, 91 e 100",
      ],
      [
        "Le polveri sono abbattute in modo efficace?",
        "C",
        2,
        "Attivare o sostituire il sistema di nebulizzazione e coprire i cumuli.",
        "All. XV, PSC",
      ],
    ],
  },
  {
    id: "ca",
    n: "Casseratura",
    k: /casser|(strutture|collegamenti|pareti|setti) [a-z ]*(in )?c\.? ?a\b\.?|carpenteria(?! metal)|(?<!getto di )(?<!getto in )(?<!getto )calcestr/,
    q: [
      [
        "Chi lavora in quota ha un piano stabile e protetto?",
        "C",
        4,
        "Fermare l'operatore in posizione instabile. Riprendere solo da ponte di lavoro o piattaforma con parapetto.",
        "artt. 115 e 126",
      ],
      [
        "Puntelli e casseri seguono il progetto o lo schema del fornitore?",
        "C",
        3,
        "Sospendere il carico e adeguare la puntellazione allo schema.",
        "artt. 142-144",
      ],
      [
        "Bordi e aperture del solaio sono protetti?",
        "C",
        4,
        "Installare parapetti sui bordi e chiudere le aperture prima di proseguire.",
        "artt. 126 e 146",
      ],
      ["I ferri di ripresa hanno i cappellotti?", "C", 2, "Proteggere tutti i ferri di ripresa verticali e orizzontali.", "PSC e POS"],
    ],
  },
  {
    id: "ar",
    n: "Posa armature",
    k: /armatur|(strutture|collegamenti|pareti|setti) [a-z ]*(in )?c\.? ?a\b\.?|\bferri\b|\bferro (d|in op|per)|ferraiol/,
    q: [
      [
        "I ferri verticali e orizzontali sporgenti sono protetti?",
        "C",
        2,
        "Installare i cappellotti su tutti i ferri sporgenti.",
        "PSC e POS",
      ],
      [
        "Ci sono camminamenti sicuri sopra l'armatura?",
        "C",
        2,
        "Predisporre tavole o passerelle per il transito sull'armatura.",
        "art. 108, All. XVIII",
      ],
      [
        "I fasci sono sollevati con accessori idonei e integri?",
        "C",
        3,
        "Fermare il sollevamento e sostituire gli accessori non idonei.",
        "art. 71, All. VI",
      ],
      [
        "Le gabbie in piedi sono stabilizzate?",
        "C",
        4,
        "Allontanare gli addetti e puntellare le gabbie prima di proseguire.",
        "art. 95, POS",
      ],
      [
        "Il posatore è autorizzato e il suo POS è verificato?",
        "D",
        3,
        "Sospendere la posa fino alla verifica del POS dell'impresa esecutrice.",
        "artt. 92 e 101",
      ],
      [
        "Con caldo intenso si rispettano le ordinanze e le pause?",
        "C",
        3,
        "Sospendere il lavoro al sole negli orari vietati dall'ordinanza regionale.",
        "ordinanza regionale, All. XV",
      ],
    ],
  },
  {
    id: "so",
    n: "Autogrù e sollevatore telescopico",
    k: /autogr|solleva(?!mento acque)(?<!impianti di solleva)|telescop|merlo|manitou|elevamento material/,
    q: [
      [
        "Il mezzo è previsto nel POS ed è stato comunicato al CSE?",
        "D",
        3,
        "Vietare l'uso del mezzo fino ad aggiornamento e verifica del POS.",
        "artt. 92 e 96, All. XV",
      ],
      [
        "L'operatore ha l'abilitazione per questo tipo di mezzo?",
        "D",
        3,
        "Fermare il mezzo e trasmettere abilitazione valida e incarico dell'operatore.",
        "art. 73",
      ],
      [
        "La verifica periodica è in corso di validità?",
        "D",
        3,
        "Vietare l'uso e trasmettere l'ultimo verbale di verifica periodica.",
        "art. 71, All. VII",
      ],
      [
        "Se noleggiato, ci sono contratto e dichiarazione del noleggiatore?",
        "D",
        2,
        "Trasmettere contratto di noleggio e dichiarazione di buono stato del mezzo.",
        "art. 72",
      ],
      [
        "Gli stabilizzatori sono estesi, su piastre e su terreno verificato?",
        "C",
        4,
        "Sospendere subito il sollevamento. Riprendere con piastre di ripartizione e portanza verificata.",
        "art. 71, All. VI, manuale d'uso",
      ],
      [
        "L'area è interdetta e nessuno sta sotto il carico?",
        "C",
        4,
        "Fermare la manovra, allontanare le persone e delimitare l'area.",
        "All. VI",
      ],
      [
        "Funi, brache e ganci sono marcati e integri?",
        "C",
        3,
        "Mettere fuori servizio gli accessori danneggiati o senza portata leggibile.",
        "art. 71, All. VI",
      ],
      [
        "Linee elettriche e altri mezzi sono a distanza sicura?",
        "C",
        4,
        "Fermare la manovra e definire le misure per l'interferenza.",
        "art. 117, PSC",
      ],
    ],
  },
  {
    id: "de",
    n: "Demolizioni",
    k: /demoli|frantum|macerie/,
    not: /amiant|eternit|idrodemol|martello demol/,
    q: [
      [
        "Il programma delle demolizioni è nel POS ed è rispettato?",
        "D",
        3,
        "Sospendere la demolizione fino alla trasmissione del programma e al riallineamento della sequenza.",
        "art. 151",
      ],
      [
        "La stabilità è stata verificata e i rinforzi sono in opera?",
        "C",
        4,
        "Interdire la zona e sospendere fino a verifica strutturale e puntellamento.",
        "art. 150",
      ],
      [
        "Gli impianti sono scollegati e sezionati?",
        "D",
        3,
        "Fermare i lavori sulle zone interessate fino al sezionamento certificato.",
        "All. XV, PSC",
      ],
      [
        "L'amianto è stato cercato prima dei lavori, con un operatore qualificato se mancavano informazioni?",
        "D",
        3,
        "Sospendere la rimozione dei materiali sospetti fino all'esito delle analisi.",
        "art. 248",
      ],
      ["La zona sottostante è sbarrata?", "C", 4, "Fermare la demolizione e sbarrare la zona di caduta dei materiali.", "art. 154"],
      [
        "Il materiale scende con canali o mezzi, senza getto dall'alto?",
        "C",
        3,
        "Vietare il getto dall'alto e usare canali di scarico o mezzi idonei.",
        "art. 153",
      ],
      [
        "Le macerie sono bagnate e la polvere è sotto controllo?",
        "C",
        2,
        "Irrorare le macerie e ripristinare il sistema di abbattimento polveri.",
        "art. 153",
      ],
    ],
  },
  {
    id: "qu",
    n: "Lavori in quota (controlli comuni)",
    k: /quota/,
    q: [
      [
        "Ci sono parapetti o reti prima di ricorrere all'anticaduta?",
        "C",
        4,
        "Sospendere il lavoro in quota e installare protezioni collettive, oppure motivarne l'impossibilità nel POS.",
        "artt. 111 e 115",
      ],
      [
        "Chi usa l'imbracatura è agganciato a un ancoraggio idoneo?",
        "C",
        4,
        "Fermare l'addetto. Riprendere solo con ancoraggio idoneo e previsto dal POS.",
        "art. 115",
      ],
      [
        "Aperture e vani sono chiusi o protetti?",
        "C",
        4,
        "Chiudere o proteggere con parapetto le aperture prima di proseguire.",
        "art. 146",
      ],
      ["Chi usa la PLE ha l'abilitazione?", "D", 3, "Fermare la PLE e trasmettere l'abilitazione dell'operatore.", "art. 73"],
      ["La PLE ha la verifica periodica valida?", "D", 3, "Vietare l'uso e trasmettere il verbale di verifica.", "art. 71, All. VII"],
      [
        "Il trabattello è completo, bloccato e montato come da manuale?",
        "C",
        3,
        "Interdire il trabattello fino al completamento secondo manuale.",
        "art. 140",
      ],
      [
        "Le scale portatili sono integre, vincolate e usate per lavori brevi?",
        "C",
        2,
        "Rimuovere le scale non idonee e sostituirle con attrezzatura adatta.",
        "art. 113",
      ],
    ],
  },
  {
    id: "ta",
    n: "Sega circolare e taglio",
    k: /\bsega\b|segatric|flessibil|smerigl/,
    q: [
      [
        "La protezione della lama è presente e funziona?",
        "C",
        4,
        "Mettere subito fuori servizio la macchina fino al ripristino della protezione.",
        "art. 71, All. V",
      ],
      ["Coltello divisore e spingitoi ci sono?", "C", 2, "Ripristinare il coltello divisore e fornire gli spingitoi.", "art. 71, All. V"],
      ["L'arresto di emergenza funziona?", "C", 3, "Fermare la macchina fino alla riparazione dell'arresto.", "art. 71, All. V"],
      ["Gli addetti usano occhiali e protezione dell'udito?", "C", 2, "Usare occhiali e otoprotettori durante il taglio.", "artt. 77 e 78"],
      [
        "Cavo e spina sono integri e collegati a un quadro protetto?",
        "C",
        3,
        "Scollegare la macchina e sostituire cavo o spina danneggiati.",
        "art. 80",
      ],
    ],
  },
  {
    id: "el",
    n: "Impianto elettrico di cantiere",
    k: /elettric.*cantiere|quadr.*cantiere|terra di cantiere|messa a terra.*cantiere/,
    q: [
      [
        "La dichiarazione di conformità copre tutti i quadri installati?",
        "D",
        3,
        "Trasmettere la dichiarazione di conformità aggiornata a tutti i quadri.",
        "D.M. 37/08",
      ],
      ["La messa a terra è stata denunciata?", "D", 2, "Trasmettere la ricevuta della denuncia dell'impianto di terra.", "D.P.R. 462/01"],
      [
        "La verifica biennale dell'impianto di terra è valida?",
        "D",
        2,
        "Trasmettere il verbale di verifica biennale o l'incarico all'organismo.",
        "D.P.R. 462/01, art. 4",
      ],
      [
        "I quadri sono da cantiere, chiusi e integri?",
        "C",
        3,
        "Sostituire o ripristinare i quadri non idonei; togliere tensione a quelli danneggiati.",
        "artt. 80 e 81",
      ],
      [
        "I cavi sono sollevati o protetti e senza giunzioni improvvisate?",
        "C",
        3,
        "Rimuovere i cavi danneggiati e proteggere quelli a terra.",
        "art. 80",
      ],
      [
        "I differenziali scattano al tasto di prova?",
        "C",
        3,
        "Mettere fuori servizio la linea fino alla sostituzione del differenziale.",
        "art. 80",
      ],
    ],
  },
  {
    id: "co",
    n: "Spazi confinati",
    k: /confinat|cunicol|cistern/,
    q: [
      [
        "L'ambiente è stato valutato e ha una procedura di lavoro?",
        "C",
        4,
        "Vietare l'accesso fino a valutazione e procedura specifica.",
        "art. 121, D.P.R. 177/11",
      ],
      [
        "L'impresa è qualificata per gli spazi confinati?",
        "D",
        3,
        "Vietare l'accesso e trasmettere i requisiti di qualificazione.",
        "D.P.R. 177/11, art. 2",
      ],
      [
        "L'aria è stata misurata prima dell'ingresso?",
        "C",
        4,
        "Far uscire gli addetti e misurare ossigeno, gas tossici e infiammabili.",
        "art. 121, D.P.R. 177/11",
      ],
      [
        "La ventilazione è attiva e sufficiente?",
        "C",
        4,
        "Far uscire gli addetti fino al ripristino della ventilazione.",
        "art. 121, D.P.R. 177/11",
      ],
      [
        "C'è un sorvegliante esterno in contatto continuo?",
        "C",
        4,
        "Sospendere l'attività fino alla presenza del sorvegliante.",
        "art. 121, D.P.R. 177/11",
      ],
      [
        "Il recupero d'emergenza è pronto e provato?",
        "C",
        4,
        "Vietare l'ingresso fino ad attrezzatura di recupero in posizione e squadra addestrata.",
        "D.P.R. 177/11, art. 3",
      ],
    ],
  },
  {
    id: "vi",
    n: "Mezzi, accessi e viabilità",
    k: /viabilit|\baccess[oi]\b(?<!controllo accessi)|transito|lavaggio ruote|movier|cancell[oi] (di|carr|acc|ped|cant)/,
    q: [
      [
        "I percorsi di mezzi e pedoni sono separati?",
        "C",
        3,
        "Separare i percorsi con barriere e aggiornare la segnaletica.",
        "art. 108, All. XVIII",
      ],
      ["I cancelli sono chiusi e l'accesso è controllato?", "C", 2, "Tenere chiusi gli accessi e ripristinare la recinzione.", "art. 109"],
      ["Il moviere c'è durante entrate, uscite e retromarce?", "C", 3, "Fermare le manovre fino alla presenza del moviere.", "PSC"],
      ["Il fondo e le rampe sono stabili?", "C", 2, "Ripristinare il fondo e delimitare i tratti cedevoli.", "art. 108, All. XVIII"],
      ["Il layout di cantiere corrisponde allo stato reale?", "D", 2, "Aggiornare il layout e trasmetterlo al CSE.", "art. 92, All. XV"],
      [
        "Le interferenze con viabilità o attività esterne sono coordinate?",
        "D",
        3,
        "Sospendere i transiti interferenti fino alla riunione di coordinamento.",
        "artt. 92 e 100",
      ],
    ],
  },
];
const CAT = {
  pm: "Ponteggi e quota",
  pu: "Ponteggi e quota",
  qu: "Ponteggi e quota",
  sc: "Terra e fondazioni",
  ca: "Strutture",
  ar: "Strutture",
  so: "Mezzi e attrezzature",
  de: "Demolizioni e bonifiche",
  ta: "Mezzi e attrezzature",
  el: "Impianti",
  co: "Controlli trasversali",
  vi: "Area e logistica",
};
L.forEach((l) => (l.c = CAT[l.id]));
// Altre lavorazioni. Riga con #: id|gruppo|nome|parole che la richiamano. Righe sotto: domanda|D o C|gravità|prescrizione|riferimento
for (const r of String.raw`#al|Area e logistica|Allestimento cantiere e recinzioni|allestimento (di |del )?(cantiere|deposit)|recinzion|cantierizz|apprestament
La recinzione è continua, stabile e impedisce l'accesso agli estranei?|C|3|Ripristinare la continuità e la stabilità della recinzione.|art. 109
Cartello di cantiere e notifica preliminare aggiornata sono esposti?|D|2|Esporre cartello e notifica preliminare aggiornata.|artt. 90 e 99
La segnaletica di sicurezza agli accessi è visibile e completa?|C|2|Integrare la segnaletica agli accessi.|artt. 161-163
Le recinzioni resistono al vento (zavorre, controventi)?|C|3|Zavorrare o controventare i tratti instabili.|PSC
L'allestimento corrisponde al layout del PSC?|D|2|Riallineare l'allestimento o trasmettere la proposta di modifica del layout.|artt. 92 e 100
#ba|Area e logistica|Baraccamenti e servizi igienici|baracc|spogliato|igienico.?assistenz|\bwc\b|servizi igienici|mensa di cantiere|infermeria
Spogliatoi, bagni e lavabi bastano per i presenti?|C|2|Adeguare il numero dei servizi ai lavoratori presenti.|All. XIII
I locali sono puliti, riscaldati e illuminati?|C|2|Ripristinare pulizia, riscaldamento e illuminazione.|All. XIII
C'è un armadietto per ogni lavoratore?|C|1|Fornire gli armadietti mancanti.|All. XIII
L'acqua potabile è disponibile?|C|2|Garantire acqua potabile in quantità sufficiente.|All. XIII
Le baracche sono fuori dal raggio dei carichi sospesi o protette?|C|4|Spostare o proteggere i baraccamenti e vietare il passaggio dei carichi.|PSC, All. VI
#de2|Area e logistica|Depositi, stoccaggi e rifiuti|stoccagg|deposit|rifiut|accatast|cassoni|smaltiment|detrit
Le cataste sono stabili e non rischiano di cadere?|C|3|Ridurre e stabilizzare le cataste.|All. XVIII, POS
I depositi sono nelle aree previste dal layout?|C|2|Spostare i materiali nelle aree previste.|PSC
Infiammabili, bombole e carburanti sono separati e ventilati?|C|3|Separare i prodotti e predisporre area ventilata ed estintore.|art. 46, PSC
Il serbatoio di carburante ha bacino di contenimento e documenti?|D|2|Trasmettere i documenti del serbatoio e ripristinare il contenimento.|PSC, prevenzione incendi
I rifiuti sono separati, identificati e senza accumuli sulle vie di transito?|C|2|Separare i rifiuti e liberare le vie di transito.|D.Lgs. 152/06
#st|Area e logistica|Cantiere stradale e traffico|stradal|traffico|carreggiat|corsia|senso unico alternato
La segnaletica temporanea segue lo schema autorizzato?|C|4|Fermare i lavori su strada fino al ripristino dello schema segnaletico.|D.M. 10/7/2002, art. 21 C.d.S.
L'ordinanza dell'ente gestore è valida ed esposta?|D|3|Trasmettere l'ordinanza valida prima di proseguire.|art. 21 C.d.S.
Chi posa la segnaletica ha la formazione specifica?|D|3|Impiegare solo addetti e preposti formati per la segnaletica stradale.|D.I. 22/1/2019
Gli addetti indossano alta visibilità della classe giusta?|C|3|Far indossare subito gli indumenti ad alta visibilità.|D.I. 22/1/2019
L'area di lavoro è separata dal traffico con barriere o coni adeguati?|C|4|Allontanare gli addetti e ripristinare la separazione dal traffico.|D.I. 22/1/2019, PSC
Il passaggio dei pedoni è protetto e continuo?|C|3|Ripristinare un percorso pedonale protetto.|C.d.S., PSC
#sm|Area e logistica|Smobilizzo e pulizia finale|smobil|rimozione cantiere|smontaggio cantier|pulizia (final|general|di sede)|ripiegament
La sequenza di smontaggio degli apprestamenti è definita?|D|2|Trasmettere la sequenza di smobilizzo.|PSC, POS
Le protezioni restano fino alla fine dei lavori che le richiedono?|C|3|Ripristinare le protezioni rimosse in anticipo.|artt. 95 e 126
Gli impianti di cantiere sono sezionati prima della rimozione?|C|4|Fermare la rimozione e sezionare le alimentazioni.|artt. 80 e 82
I carichi in uscita sono movimentati in area delimitata?|C|3|Delimitare l'area di carico.|All. VI
Prodotti e residui sono stati allontanati correttamente?|C|2|Rimuovere residui e prodotti pericolosi.|D.Lgs. 152/06
#bb|Demolizioni e bonifiche|Bonifica bellica|bellic|ordign|ferromagnet|anomali|\bbst\b|\bbob\b
L'impresa è iscritta all'albo per la bonifica bellica?|D|3|Sospendere la bonifica fino alla verifica dell'iscrizione.|artt. 91 e 104
Il documento di bonifica è approvato dall'autorità militare?|D|3|Trasmettere parere vincolante e prescrizioni.|art. 91, D.M. 82/2015
L'area è delimitata e vietata alle altre imprese?|C|4|Allontanare le altre imprese e delimitare l'area.|PSC
Le anomalie sono tracciate, numerate e chiuse una per una?|D|3|Aggiornare il registro delle anomalie con l'esito di ciascuna.|PSC
Le profondità di scavo restano dentro la quota bonificata?|C|4|Fermare lo scavo oltre la quota bonificata.|artt. 28 e 100
L'attestato di bonifica è disponibile prima degli scavi?|D|3|Non avviare gli scavi senza attestazione.|D.M. 82/2015
#am|Demolizioni e bonifiche|Bonifica amianto|amiant|eternit
Il piano di lavoro è stato presentato all'ASL nei termini?|D|3|Sospendere la rimozione e trasmettere il piano con prova di invio.|art. 256
L'impresa è iscritta all'Albo gestori per la bonifica amianto?|D|3|Sospendere e trasmettere l'iscrizione.|art. 256
Gli addetti hanno formazione specifica e idoneità?|D|3|Allontanare gli addetti privi di abilitazione o idoneità.|artt. 258 e 259
La zona è confinata, segnalata e vietata agli altri?|C|4|Fermare i lavori e ripristinare confinamento e segnaletica.|art. 252
Maschere, tute e decontaminazione sono usate come da piano?|C|4|Fermare gli addetti fino all'uso corretto di DPI e decontaminazione.|artt. 251 e 252
Il materiale è trattato, imballato ed etichettato?|C|3|Incapsulare, imballare ed etichettare il materiale rimosso.|art. 251
Prima di riprendere altre attività è documentata l'assenza di rischio nell'area?|D|3|Non riaprire l'area senza esito favorevole.|art. 256, D.M. 6/9/1994
#in|Demolizioni e bonifiche|Indagini, carotaggi e campionamenti|carotagg|campionament|saggio|indagin|sondagg|prelievo
I sottoservizi e i cavi nella zona sono verificati?|D|3|Sospendere fino alla verifica di cavi e sottoservizi.|PSC
La struttura resta stabile durante il saggio?|D|3|Acquisire il benestare del progettista strutturale.|PSC
La carotatrice è ancorata e l'area dietro o sotto è interdetta?|C|3|Fissare la macchina e interdire l'area di uscita della carota.|art. 71
La lavorazione è a umido o con aspirazione?|C|2|Lavorare a umido o con aspirazione delle polveri.|artt. 225 e 237
Il foro o lo scavo di saggio viene protetto a fine lavoro?|C|3|Chiudere o proteggere il foro.|artt. 126 e 146
#pa|Terra e fondazioni|Pali, micropali e diaframmi|\bpali\b(?! (per |di )?(pubbl|illum))|micropal|palificat|diaframm|trivell|perforaz|jet grouting
Il piano di lavoro regge il peso della macchina?|C|4|Fermare la macchina fino alla verifica della portanza.|POS, All. XV
Gli organi rotanti sono segregati e con arresto funzionante?|C|4|Fermare la macchina fino al ripristino dei ripari.|art. 71, All. V
Nessuno sta nel raggio della perforatrice oltre agli addetti?|C|4|Allontanare le persone e delimitare l'area.|art. 71, PSC
Il foro aperto è coperto o protetto?|C|4|Coprire o recintare i fori aperti.|art. 146, PSC
Gabbie e tubi sono sollevati con accessori idonei?|C|3|Sostituire gli accessori non idonei.|All. VI
Fanghi e tubi in pressione sono controllati e vincolati?|C|3|Vincolare le tubazioni e contenere i fanghi.|art. 71
#be|Terra e fondazioni|Palancole, berlinesi e tiranti|palancol|berlines|tirant[ie] (di terr|a trefol|ancor|prov|nel terr)|paratia
La sequenza di scavo e tiranti segue il progetto?|C|4|Fermare lo scavo e ripristinare la sequenza di progetto.|art. 119, progetto
Durante la tesatura nessuno sta davanti ai tiranti?|C|4|Interdire l'area davanti alle testate.|POS
Il monitoraggio degli spostamenti è attivo e nei limiti?|D|3|Trasmettere le letture e sospendere oltre soglia.|PSC, progetto
L'infissione avviene con area interdetta?|C|3|Delimitare il raggio di azione.|art. 71, PSC
Le vibrazioni sugli edifici vicini sono controllate?|D|2|Attivare il monitoraggio delle vibrazioni.|All. XV, PSC
#re|Terra e fondazioni|Reinterri, rilevati e compattazione|reinterr|rilevat|compattaz|\brullo\b|costipament|vespaio in ghiaia
I muri controterra possono ricevere la spinta?|D|3|Sospendere il reinterro fino al benestare della Direzione Lavori.|progetto
Il rullo lavora lontano dal bordo?|C|4|Arretrare il mezzo e segnalare il limite di transito.|artt. 118 e 120
Pedoni e mezzi sono separati nella zona?|C|3|Delimitare la zona di manovra.|art. 108
Avvisatori, girofaro e cintura funzionano e sono usati?|C|3|Fermare il mezzo fino al ripristino.|art. 71, All. V
Lo scavo residuo resta protetto?|C|3|Ripristinare la protezione del ciglio.|artt. 118 e 126
#tr|Terra e fondazioni|Posa tubazioni e sottoservizi in trincea|trincea|fognatur|acquedott|sottoserviz|allacci
La trincea è armata o ha pareti sicure?|C|4|Vietare l'ingresso fino all'armatura della trincea.|art. 119
I tubi sono calati senza persone sotto il carico?|C|4|Fermare il calo e allontanare gli addetti.|All. VI
Gli enti gestori hanno indicato le reti esistenti?|D|3|Acquisire le planimetrie e tracciare le reti.|PSC
Lo scavo vicino alle reti è fatto a mano?|C|3|Fermare il mezzo e proseguire a mano.|PSC
Pozzetti e camere sono trattati come spazi confinati?|C|4|Vietare l'accesso fino a valutazione e procedura.|art. 121, D.P.R. 177/11
La trincea aperta è protetta e segnalata anche di notte?|C|3|Installare barriere e luci.|artt. 118 e 126
#sf|Terra e fondazioni|Sottofondazioni e opere provvisionali|sottofondaz|puntellament|cuci.?scuci|messa in sicurezza del muro
C'è un progetto delle opere provvisionali?|D|3|Sospendere e trasmettere il progetto firmato.|art. 119, progetto
Si lavora per campioni alternati come da progetto?|C|4|Fermare lo scavo fuori sequenza.|progetto
I puntelli sono serrati, verticali e ben appoggiati?|C|4|Allontanare gli addetti e ripristinare i puntelli.|POS
Le lesioni sono monitorate?|D|3|Installare i controlli e trasmettere le letture.|PSC
La zona è interdetta ai non addetti?|C|3|Delimitare la zona.|PSC
#pr|Strutture|Montaggio prefabbricati|prefabbric|pannelli in cls|tegoli
Il piano di montaggio è in cantiere e seguito?|D|3|Sospendere il montaggio e trasmettere il piano.|Circolare 13/1982, POS
I pezzi restano agganciati finché non sono fissati o puntellati?|C|4|Fermare lo sgancio e stabilizzare gli elementi.|Circolare 13/1982
I montatori in quota sono protetti contro la caduta?|C|4|Fermare gli addetti non protetti.|art. 115
L'area di montaggio è interdetta?|C|4|Allontanare le persone dalla zona.|PSC, All. VI
Ganci e punti di sollevamento sono quelli del fornitore?|C|3|Usare solo i punti previsti dal fornitore.|All. VI, POS
Il vento è sotto il limite della gru e del piano?|C|4|Sospendere i sollevamenti.|All. VI, manuale d'uso
#cm|Strutture|Carpenteria metallica|carpenteria metall|(?<!smontaggio )(strutture|collegament|opere)[a-z ]*acciaio|travi metall|struttur[ae] in ferro|bullonat|carpenteria pesante
La sequenza di montaggio garantisce la stabilità in ogni fase?|C|4|Sospendere e trasmettere la sequenza con i controventi provvisori.|POS, progetto
Chi imbullona in quota lavora da PLE, ponte o è agganciato?|C|4|Fermare l'addetto e predisporre un accesso sicuro.|artt. 111 e 115
Le travi restano in tiro fino al fissaggio minimo previsto?|C|4|Non sganciare prima del fissaggio.|POS
Bulloni e utensili sono trattenuti contro la caduta?|C|3|Usare contenitori e cordini per gli utensili.|PSC
L'area sotto è interdetta?|C|4|Interdire l'area sotto il montaggio.|PSC, All. VI
#le|Strutture|Strutture in legno|(strutture|solai|tett|trav)[a-z ]*legno|lamellar|x.?lam|orditura|capriat
I pannelli e le travi sono puntellati prima dello sgancio?|C|4|Stabilizzare gli elementi prima dello sgancio.|POS
I bordi dei solai sono protetti man mano?|C|4|Installare i parapetti prima di proseguire.|art. 126
Chiodatrici e seghe hanno le protezioni?|C|3|Ripristinare le protezioni.|art. 71, All. V
C'è un presidio antincendio vicino al legno?|C|2|Posizionare estintori idonei.|art. 46
I trattamenti del legno sono fatti con aerazione e DPI?|C|2|Garantire aerazione e DPI da scheda di sicurezza.|art. 225
#sl|Strutture|Solai, predalles e lamiera grecata|\bsolai|predalles|lamiera grecata|travett(?!i, list)|pignatt|impalcato
Sotto il solaio in posa c'è protezione dalla caduta (reti, impalcato)?|C|4|Fermare la posa e installare reti o impalcato.|artt. 115 e 148
I puntelli sono in opera prima della posa?|C|4|Allontanare gli addetti e completare i puntelli.|art. 142, progetto
I bordi e i vani scala sono protetti?|C|4|Installare parapetti e chiudere i vani.|artt. 126 e 146
Il materiale sul solaio è distribuito e non concentrato?|C|3|Ridistribuire i carichi.|progetto
Le lastre sono fissate prima del passaggio?|C|4|Vietare il passaggio sulle lastre non fissate.|art. 148
#mu|Strutture|Murature e tamponamenti|\bmuratur(?!e degrado)|tampon|partizioni|divisori|muro perimetral|blocchi|tramezz
Il ponte di lavoro è completo di parapetto?|C|4|Completare il ponte di lavoro.|artt. 126 e 139
I ponti su cavalletti sono sotto 2 m e con impalcato completo?|C|3|Adeguare o sostituire i ponti su cavalletti.|art. 139
I bancali non sovraccaricano impalcati e solai?|C|3|Alleggerire gli impalcati.|art. 124, progetto
I muri freschi sono stabilizzati contro il vento?|C|3|Puntellare i muri non ancora vincolati.|POS
La protezione verso il vuoto resta fino a muro finito?|C|4|Ripristinare il parapetto rimosso.|art. 126
Il taglio dei blocchi è a umido o aspirato?|C|2|Tagliare a umido o con aspirazione.|artt. 225 e 237
#cs|Strutture|Rinforzi strutturali e aperture in breccia|rinforzo muro|cerchiatur|breccia|\bfrp\b|consolidament|fibre di carbonio|placcagg
I puntelli sono in opera prima del taglio?|C|4|Fermare il taglio e puntellare.|art. 150, progetto
La sequenza segue il progetto strutturale?|C|4|Sospendere e riallineare la sequenza.|progetto
Il piano sopra è libero da carichi e persone?|C|3|Liberare e interdire la zona sovrastante.|PSC
Resine e malte sono usate secondo scheda di sicurezza?|C|2|Trasmettere le schede e usare i DPI indicati.|artt. 225 e 227
Le polveri di taglio sono controllate?|C|2|Usare acqua o aspirazione.|artt. 225 e 237
#tc|Strutture|Taglio e idrodemolizione del calcestruzzo|taglio cls|taglio del calcestr|filo diamant|idrodemol|idroscarif|disco diamant
L'area di proiezione è interdetta?|C|4|Fermare il taglio e interdire l'area.|art. 71, PSC
Il pezzo tagliato è sostenuto prima del distacco?|C|4|Fermare il taglio e vincolare il blocco.|POS
Protezioni di disco, filo e getto sono montate?|C|4|Mettere fuori servizio fino al ripristino.|art. 71, All. V
Gli addetti usano udito, occhi e vie respiratorie protetti?|C|2|Far usare i DPI previsti.|artt. 77 e 78
L'acqua di lavorazione è raccolta e lontana da parti elettriche?|C|3|Raccogliere l'acqua e proteggere i collegamenti.|art. 80
#co2|Coperture|Coperture e tetti|copertur[ae](?! provv)|\btett[oi]\b|tegole|\bcoppi\b|manto di cop
La copertura regge il peso di persone e materiali?|D|3|Vietare l'accesso fino alla verifica di portata.|art. 148
Il perimetro ha parapetti o ponteggio più alto della gronda?|C|4|Fermare i lavori e completare la protezione perimetrale.|artt. 115 e 126
Lucernari e lastre fragili sono protetti e segnalati?|C|4|Proteggere lucernari e lastre fragili.|art. 148
L'accesso al tetto è sicuro?|C|3|Predisporre un accesso stabile e vincolato.|art. 113, PSC
I materiali sono vincolati contro vento e scivolamento?|C|3|Vincolare o rimuovere i materiali.|PSC
Con pioggia, gelo o vento i lavori sono fermi?|C|4|Sospendere i lavori in copertura.|PSC, POS
#gu|Coperture|Impermeabilizzazione e guaine|guain|imperm[e]?ab|bitum|cannello
C'è il permesso di lavoro a caldo con controllo dopo la fine?|D|3|Attivare il permesso e il controllo a fine lavoro.|art. 46, POS
L'estintore è accanto al punto di posa?|C|3|Fermare l'uso della fiamma fino alla presenza dell'estintore.|art. 46
Bombole, tubi e valvole sono integri e la bombola è in piedi?|C|3|Sostituire i componenti danneggiati e vincolare la bombola.|All. VI
I materiali combustibili vicini sono protetti o rimossi?|C|3|Allontanare o proteggere i combustibili.|art. 46
Il bordo è protetto?|C|4|Installare la protezione di bordo.|artt. 115 e 126
Primer e solventi sono usati con aerazione?|C|3|Garantire aerazione ed eliminare gli inneschi.|art. 225
#fv|Coperture|Lattoneria e pluviali|lattoner|grondai|pluvial|scossalin
C'è una protezione di bordo o un ancoraggio certificato?|C|4|Fermare i lavori fino a protezione o ancoraggio idoneo.|art. 115
L'area sotto il bordo è interdetta?|C|4|Interdire l'area sottostante.|PSC
La saldatura di rame o zinco ha permesso ed estintore?|C|3|Attivare permesso ed estintore.|art. 46
Il sollevamento delle lamiere tiene conto del vento?|C|3|Sospendere con vento oltre il limite.|All. VI
Le lamiere sono vincolate e maneggiate con guanti antitaglio?|C|2|Vincolare le lamiere e fornire guanti idonei.|artt. 77 e 78
#it|Finiture|Intonaci e rasature|inton|rasatur
Il ponte di lavoro è completo e adatto all'altezza?|C|3|Completare il ponte di lavoro.|artt. 126 e 139
L'intonacatrice ha tubi integri e scarico pressione prima dello smontaggio?|C|3|Fermare la macchina e ripristinare tubi e giunti.|art. 71, manuale d'uso
Gli occhi sono protetti da schizzi e calce?|C|2|Far usare occhiali e guanti.|artt. 77 e 78
Sacchi e carichi sono movimentati con ausili?|C|2|Fornire ausili per la movimentazione.|art. 168
Aperture e vani al piano sono protetti?|C|4|Proteggere le aperture.|art. 146
#cg|Finiture|Cartongesso e controsoffitti|cartongess|controsoffitt|lastre in gesso
Il trabattello è completo, frenato e usato fermo?|C|4|Interdire il trabattello fino al ripristino.|art. 140
Nessuno lavora in quota su scale per lavori lunghi?|C|3|Sostituire le scale con trabattello o ponte.|artt. 111 e 113
Le lastre sono accatastate stabili e movimentate con ausili?|C|2|Stabilizzare le cataste e usare alzalastre.|art. 168
Il taglio e la levigatura sono con aspirazione?|C|2|Usare aspirazione e protezione respiratoria.|art. 225
Sopra il controsoffitto le linee sono fuori tensione?|C|3|Sezionare le linee prima del lavoro.|art. 82
#pv|Finiture|Pavimenti e rivestimenti|paviment[oi]\b|piastrell|rivestiment|cementine|parquet|resina|levigat
La taglierina ha protezione, acqua e differenziale?|C|3|Fermare la macchina fino al ripristino.|artt. 71 e 80
Colle e resine hanno scheda di sicurezza e aerazione?|D|2|Trasmettere le schede e aerare i locali.|artt. 225 e 227
Le zone fresche o scivolose sono segnalate?|C|2|Delimitare e segnalare.|art. 163
Chi lavora in ginocchio ha protezioni e pause?|C|1|Fornire ginocchiere e alternare i compiti.|artt. 77 e 168
Le vie di fuga restano libere durante la posa?|C|3|Garantire una via di uscita alternativa.|All. XIII
#sr|Finiture|Serramenti esterni e vetri|serrament(?!i intern)|(?<!pareti )(?<!facciata )vetrat[ae](?! intern)|vetri|infissi
Durante la posa il vano verso il vuoto è protetto?|C|4|Fermare la posa e proteggere il vano o ancorare l'addetto.|artt. 115 e 146
Le ventose sono verificate e adatte al peso?|C|3|Mettere fuori servizio le ventose non idonee.|All. VI
Le lastre sono stoccate su cavalletti e legate?|C|3|Stabilizzare e legare le lastre.|POS
L'area sotto la posa è interdetta?|C|4|Interdire l'area sottostante.|PSC
Gli addetti usano guanti e maniche antitaglio?|C|2|Fornire i DPI antitaglio.|artt. 77 e 78
#ti|Finiture|Tinteggiatura e verniciatura|tinteggi|vernic|pittur
Le schede di sicurezza dei prodotti sono disponibili?|D|2|Trasmettere le schede dei prodotti in uso.|art. 227
I locali sono aerati e senza inneschi?|C|3|Aerare ed eliminare le fonti di innesco.|artt. 225 e 46
La protezione respiratoria è quella giusta per lo spruzzo?|C|3|Fornire filtri adatti al prodotto.|artt. 77 e 225
Scale e trabattelli sono usati correttamente?|C|3|Sostituire o completare l'attrezzatura.|artt. 113 e 140
Solventi e stracci sono in contenitori chiusi?|C|2|Conservare in contenitori chiusi e separati.|art. 225
#cp|Finiture|Cappotto e isolamento esterno|cappotto|isolante (esterno|su copertura)|esterna isolante|lana di roccia|schiuma
Il ponteggio resta completo mentre si posa (ancoraggi, distanza)?|C|3|Ripristinare ancoraggi e protezione interna.|artt. 136 e 138
Gli ancoraggi tolti sono sostituiti subito?|C|4|Interdire il tratto e ripristinare gli ancoraggi.|art. 134, PiMUS
Il materiale combustibile è stoccato lontano da inneschi?|C|3|Separare i pannelli da fiamme e scintille.|art. 46
Le fibre minerali sono maneggiate con DPI?|C|2|Fornire guanti, occhiali e protezione respiratoria.|artt. 77 e 225
La schiuma a spruzzo è applicata con area interdetta e aerata?|C|3|Interdire e aerare l'area.|art. 225
#sb|Finiture|Sabbiatura e idropulizia|sabbiat|idropuliz|idrolavagg|idroscrost
L'area di proiezione è confinata con teli?|C|3|Confinare l'area prima di proseguire.|PSC
L'operatore ha casco o maschera adatti al trattamento?|C|3|Fermare l'operatore fino all'uso dei DPI.|artt. 77 e 225
La lancia si ferma al rilascio della leva?|C|4|Mettere fuori servizio la lancia.|art. 71, All. V
L'abrasivo è privo di silice libera?|D|3|Sostituire l'abrasivo e trasmettere la scheda.|artt. 235 e 236
I vecchi rivestimenti sono stati analizzati (piombo, amianto)?|D|3|Sospendere fino alle analisi.|artt. 223 e 248
#ie|Impianti|Impianti elettrici dell'edificio|impianti elettric|impianto elettrico(?!.*cantiere)|distribuzione elettric|apparati meccanici|impianti elettrici(?!.*cantiere)|distribuzione (principale|secondaria)(?!.*(idr|fluid))|\bi\.e\.|\bf\.? ?m\.|\bq\.? ?e\.|forza motrice|forza motore|montaggi elettric|impianto di energia|canalin|cablagg|passerelle elettric|illuminaz
Le linee sono sezionate, bloccate e verificate senza tensione?|C|4|Fermare il lavoro e mettere fuori tensione.|artt. 82 e 83
Gli addetti hanno la qualifica elettrica adatta (PES, PAV, PEI)?|D|3|Trasmettere le attribuzioni del datore di lavoro.|art. 82, CEI 11-27
Il quadro nuovo è segnalato e chiuso durante i lavori?|C|3|Chiudere e segnalare il quadro.|artt. 80 e 81
Il lavoro in quota è fatto da trabattello o PLE idonei?|C|3|Usare attrezzatura idonea.|artt. 111 e 140
Chi dà tensione è uno solo e lo comunica a tutti?|D|3|Nominare il responsabile e definire la procedura.|artt. 82 e 92
#lt|Impianti|Lavori su cabine e linee elettriche|media tensione|linea aerea|linee aeree|alta tensione|\bmt\b
Il gestore ha confermato fuori servizio e messa a terra?|C|4|Sospendere fino alla conferma scritta.|artt. 82 e 83
Le distanze dalle parti attive sono rispettate da mezzi e persone?|C|4|Fermare le attività entro la distanza di sicurezza.|artt. 83 e 117, All. IX
Il piano di lavoro e il preposto ai lavori sono definiti?|D|3|Trasmettere piano e nomina.|CEI 11-27
L'area è delimitata e segnalata?|C|3|Delimitare e segnalare.|art. 163
Attrezzi e guanti isolanti sono integri e verificati?|C|3|Sostituire i dispositivi non idonei.|artt. 77 e 82
#ii|Impianti|Impianti idraulici e termici|idraulic|\btermic|riscaldament|pendinagg|scarichi
Il lavoro a caldo sui tubi ha permesso ed estintore?|C|3|Attivare permesso ed estintore.|art. 46
I tubi sospesi sono fissati prima di lasciarli?|C|3|Completare gli staffaggi.|POS
Le reti esistenti sono intercettate e svuotate?|C|3|Intercettare e scaricare la rete.|PSC
Se si ferma l'antincendio esistente, c'è una misura sostitutiva concordata?|D|3|Non fermare l'impianto senza misura compensativa concordata.|artt. 43 e 46, PSC
Cavedi e passaggi nei solai restano protetti?|C|4|Proteggere le aperture.|art. 146
#ae|Impianti|Canali aria, UTA e macchine in copertura|canali aria|aeraulic|distribuzione aria|ventilazione|apparecchiature e accessori|batterie uta|canalizzaz|\buta\b|ventilazione meccan|condizionam|chiller|pompa di calore
Il piano di sollevamento della macchina è definito?|D|3|Trasmettere il piano con peso, sbraccio e percorso.|All. VI
La struttura regge la macchina nelle fasi di posa?|D|3|Acquisire il benestare strutturale.|progetto
La copertura o il piano di posa hanno protezione dei bordi?|C|4|Installare le protezioni.|artt. 115 e 126
I canali pesanti sono alzati con elevatori e non a mano?|C|2|Usare alzacanali o elevatori.|art. 168
I ventilatori non possono partire durante il montaggio?|C|4|Sezionare e bloccare l'alimentazione.|art. 71, All. VI
#ga|Impianti|Gas e centrale termica|\bgas\b(?! (refrig|medic|tecnic))(?<!antincendio a gas)|metano|centrale termica|caldai
La rete è intercettata e bonificata prima di lavorare?|C|4|Fermare i lavori e bonificare la tubazione.|artt. 289 e 290
L'aria è controllata con rilevatore?|C|4|Allontanare gli addetti e misurare.|artt. 289 e 290
Gli inneschi sono esclusi dalla zona?|C|4|Eliminare gli inneschi e interdire l'area.|art. 289
L'installatore è abilitato?|D|3|Trasmettere l'abilitazione dell'impresa.|D.M. 37/08
La prova di tenuta è documentata prima della messa in servizio?|D|3|Non attivare senza verbale di prova.|D.M. 37/08
#as|Impianti|Ascensori e vani corsa|ascensor|elevator[ie]|impianti di sollevamento|vano corsa|montalettigh
Gli sbarchi ai piani sono chiusi con parapetto o porta?|C|4|Chiudere subito tutti gli sbarchi.|artt. 126 e 146
Nel vano lavora una sola impresa alla volta?|C|4|Fermare le lavorazioni sovrapposte.|art. 92, PSC
C'è una protezione dalla caduta di materiali dall'alto?|C|4|Installare l'impalcato di protezione.|PSC
Il ponte nel vano è progettato e completo?|D|3|Trasmettere schema e completare il ponte.|artt. 122 e 126
La cabina è bloccata contro movimenti imprevisti?|C|4|Bloccare la cabina e sezionare.|art. 71, All. VI
Fossa e fondo vano sono asciutti e accessibili in sicurezza?|C|2|Ripristinare accesso e pulizia.|PSC
#pc|Impianti|Prove in pressione, collaudi e avviamenti|collaud|prova di tenuta|prove in pression|messa in servizio|commissioning|avviamento|prova idraulica|prova di carico
Esiste una procedura di prova con pressioni e responsabile?|D|3|Trasmettere la procedura prima della prova.|POS
L'area è interdetta durante la prova?|C|4|Allontanare le persone e delimitare.|PSC
Manometri e valvole di sicurezza sono tarati?|D|3|Sostituire o tarare gli strumenti.|art. 71
Le altre imprese sono avvisate prima di dare energia o fluidi?|C|4|Sospendere l'avviamento e avvisare tutte le imprese.|art. 92
Dopo la prova l'impianto è scaricato in modo controllato?|C|3|Scaricare la pressione prima di intervenire.|POS
#gt|Mezzi e attrezzature|Gru a torre|\bgru a+ (a )?torre|gru a torre|gru di cantiere|grù a torre
La verifica annuale e quella trimestrale delle funi sono valide?|D|3|Vietare l'uso e trasmettere le verifiche.|art. 71, All. VI e VII
Il basamento e il corretto montaggio sono certificati?|D|3|Trasmettere calcolo del basamento e dichiarazione di montaggio.|art. 71
Il gruista è abilitato per la gru a torre?|D|3|Fermare la gru fino alla presenza di gruista abilitato.|art. 73
Le interferenze con altre gru sono regolate?|D|3|Sospendere le manovre in interferenza e definire precedenze.|art. 92, PSC
I carichi non passano sopra persone e aree pubbliche?|C|4|Vietare il passaggio e delimitare.|All. VI
Limitatori e anemometro funzionano?|C|3|Mettere fuori servizio fino al ripristino.|art. 71, All. V
A fine turno la gru è in bandiera e senza carichi?|C|3|Applicare la procedura di fuori servizio.|manuale d'uso
#mt|Mezzi e attrezzature|Montacarichi, argani e ascensori da cantiere|montacarich|argan|paranco|ascensore da cantiere|sollevamento artigianal|carrucol
L'apparecchio è marcato CE e montato come da manuale?|D|3|Vietare l'uso degli apparecchi artigianali o non conformi.|artt. 70 e 71
Il supporto regge ed è stato verificato?|C|4|Fermare l'uso fino alla verifica del supporto.|art. 71, All. VI
Gli sbarchi hanno cancelli o parapetti?|C|4|Installare le protezioni agli sbarchi.|art. 126
La verifica periodica è valida, se dovuta?|D|3|Trasmettere il verbale di verifica.|art. 71, All. VII
La portata è esposta e rispettata?|C|3|Esporre la portata e ridurre i carichi.|All. V e VI
La zona sotto il tiro è interdetta?|C|4|Interdire la zona.|All. VI
#mm|Mezzi e attrezzature|Escavatori, pale e macchine movimento terra|escavator|\bpala\b|\bterna\b|minipal|dumper|autocarr|bobcat
L'operatore ha l'abilitazione per quella macchina, se prevista?|D|3|Fermare la macchina e trasmettere l'abilitazione.|art. 73
Documenti, marcatura CE e manutenzione sono disponibili?|D|2|Trasmettere la documentazione completa.|artt. 70 e 71
Cintura, struttura antiribaltamento e avvisatori funzionano?|C|3|Fermare la macchina fino al ripristino.|art. 71, All. V
L'attacco rapido e l'accessorio sono bloccati?|C|4|Fermare la macchina e bloccare l'accessorio.|art. 71, manuale d'uso
Se solleva carichi, la macchina è abilitata a farlo?|D|3|Vietare il sollevamento con macchina non prevista.|art. 71, All. VI
Le chiavi sono tolte nelle pause?|C|1|Togliere le chiavi a mezzo fermo.|art. 71
#ce|Mezzi e attrezzature|Carrelli elevatori e carico e scarico|carrello|muletto|transpallet|carico e scarico|scarico material|approvvigion
Il carrellista è abilitato e incaricato?|D|3|Fermare il mezzo e trasmettere abilitazione e incarico.|art. 73
L'area di scarico è delimitata?|C|3|Delimitare l'area.|All. VI, PSC
L'autista resta in zona sicura durante lo scarico?|C|3|Allontanare l'autista dalla zona di manovra.|art. 26
Nessuno è sollevato sulle forche?|C|4|Fermare subito l'uso improprio.|art. 71, All. VI
I carichi sul camion sono stabili prima di slegarli?|C|4|Fermare lo scarico e stabilizzare il carico.|POS
#sa|Mezzi e attrezzature|Saldatura e lavori a caldo|saldat|ossiacet|ossitagl|cannell|lavori a caldo|fiamma
C'è il permesso di lavoro a caldo?|D|3|Attivare il permesso prima di proseguire.|art. 46, POS
Combustibili rimossi ed estintore a portata?|C|3|Rimuovere i combustibili e posizionare l'estintore.|art. 46
Le bombole sono legate e hanno valvole di non ritorno?|C|3|Vincolare le bombole e sostituire i dispositivi mancanti.|All. VI
Fumi e gas sono aspirati?|C|2|Installare aspirazione localizzata.|artt. 225 e 237
Ci sono schermi per chi lavora vicino?|C|2|Installare gli schermi.|art. 217
In ambienti chiusi l'aria è controllata?|C|4|Fermare il lavoro fino al controllo dell'aria.|art. 223, POS
#bt|Mezzi e attrezzature|Betoniere, molazze e utensili|betonier|molazza|utensil|trapan|martello demol|flex
I ripari di ingranaggi e volano ci sono?|C|3|Fermare la macchina fino al ripristino.|art. 71, All. V
La postazione fissa è protetta dalla caduta di materiali?|C|3|Installare la tettoia di protezione.|art. 114
L'utensile ha impugnature, ripari e cavo integri?|C|3|Mettere fuori servizio l'utensile.|artt. 71 e 80
L'uso di martelli e vibranti è limitato nel tempo?|D|2|Definire turni in base alla valutazione delle vibrazioni.|artt. 201-203
I DPI per udito, occhi e polveri sono usati?|C|2|Far usare i DPI.|artt. 77 e 78
#fu|Mezzi e attrezzature|Lavori su fune|su fune|\bfuni\b|edilizia acrobat|disgaggio
Il lavoro su fune è giustificato rispetto a ponteggio o PLE?|D|3|Trasmettere la motivazione nel POS.|artt. 111 e 116
Ci sono due funi con ancoraggi separati?|C|4|Fermare gli addetti fino al doppio ancoraggio.|art. 116
Gli addetti hanno l'abilitazione specifica valida?|D|3|Fermare gli addetti non abilitati.|art. 116, All. XXI
Il sorvegliante e il piano di recupero ci sono?|C|4|Sospendere fino alla presenza di sorvegliante e soccorso.|art. 116
L'area sotto è interdetta?|C|4|Interdire l'area sottostante.|PSC
Funi e imbracature hanno controlli validi?|D|3|Sostituire i materiali senza controllo valido.|artt. 71 e 77
#af|Infrastrutture|Asfaltature e fresature|asfaltat|fresatur|conglomerat|finitrice|tappetino
Nessuno sta tra camion e finitrice?|C|4|Fermare la stesa e allontanare le persone.|PSC, art. 71
Le retromarce sono guidate da un moviere?|C|3|Impiegare un moviere.|PSC
Gli addetti hanno DPI per calore e fumi?|C|2|Fornire DPI adatti.|artt. 77 e 225
Chiusini e sottoservizi sono segnalati prima della fresatura?|C|2|Segnalare chiusini e reti.|PSC
La protezione dal traffico è completa?|C|4|Ripristinare la separazione dal traffico.|D.I. 22/1/2019
Con caldo intenso ci sono pause e turni adatti?|C|3|Rimodulare gli orari.|ordinanze regionali, POS
#pn|Infrastrutture|Ponti e viadotti|viadott|\bponte\b stradal|cavalcavia|\bvaro\b|\bconci\b|pulvin
Il piano di varo è approvato e seguito?|D|3|Sospendere il varo e trasmettere il piano.|POS, progetto
Le attrezzature speciali hanno calcolo e collaudo?|D|3|Trasmettere calcolo e collaudo.|artt. 70 e 71
Bordi e testate hanno parapetti continui?|C|4|Installare i parapetti.|art. 126
Sotto l'impalcato traffico e persone sono esclusi nelle fasi critiche?|C|4|Interrompere la fase e interdire l'area.|PSC
Il limite di vento è definito e misurato?|C|4|Sospendere oltre il limite.|manuale d'uso, POS
Il recupero di un infortunato in quota è pianificato?|D|3|Trasmettere la procedura di recupero.|artt. 43 e 45
#gl|Infrastrutture|Gallerie e lavori in sotterraneo|galleri|sotterrane|tunnel|\btbm\b|spritz
Ventilazione e controllo dell'aria sono attivi?|C|4|Evacuare fino al ripristino.|D.P.R. 320/1956
Il fronte è stato disgaggiato e verificato prima dell'accesso?|C|4|Vietare l'accesso al fronte.|D.P.R. 320/1956
Le presenze in galleria sono registrate in ingresso e uscita?|C|3|Attivare il controllo delle presenze.|PSC
Comunicazioni, luci di emergenza e autosalvatori funzionano?|C|4|Sospendere fino al ripristino.|D.P.R. 320/1956, PSC
Mezzi e pedoni sono separati e visibili?|C|4|Separare i percorsi.|D.P.R. 320/1956
Il rischio gas è classificato e gestito?|D|3|Sospendere e trasmettere la classificazione.|D.P.R. 320/1956
#fe|Infrastrutture|Lavori ferroviari e tranviari|ferrovi|binari|tranvi|metropolitan|\brfi\b
La protezione dal passaggio dei treni è attiva e scritta?|C|4|Allontanare tutti dalla sede e sospendere.|L. 191/1974, PSC
Il personale di scorta è abilitato e presente?|C|4|Sospendere fino alla presenza dell'agente abilitato.|L. 191/1974
La linea di contatto è disalimentata e messa a terra?|C|4|Sospendere fino alla conferma scritta.|artt. 82, 83 e 117
Mezzi e materiali restano fuori dalla sagoma?|C|4|Arretrare mezzi e materiali.|norme del gestore
Gli addetti hanno alta visibilità e abilitazioni del gestore?|C|3|Allontanare gli addetti non in regola.|norme del gestore
#ac|Infrastrutture|Lavori in alveo, vicino o sopra l'acqua|alveo|fiume|torrente|canale irrigu|in acqua|marittim|banchin|\bdiga\b
L'allerta meteo e la piena sono controllate ogni giorno?|D|3|Sospendere e attivare la procedura di allerta.|All. XV, PSC
Le vie di risalita rapida sono pronte?|C|4|Predisporre le vie di risalita prima di proseguire.|PSC
Giubbotti e mezzi di salvataggio ci sono?|C|4|Fermare gli addetti fino alla dotazione.|art. 77, PSC
Mezzi e materiali vengono tolti dall'alveo a fine turno?|C|3|Spostare mezzi e materiali in area sicura.|PSC
Nessuno lavora da solo vicino all'acqua?|C|3|Garantire la presenza di un secondo addetto.|POS
#ve|Infrastrutture|Verde, abbattimento alberi e diserbo|\balber[oi]\b|abbatt?imenti|disbosc|potatur|diserb|decespugl|motoseg|sfalc
L'area di caduta è interdetta per almeno due altezze?|C|4|Fermare l'abbattimento e ampliare l'area.|POS
L'addetto alla motosega è formato e protetto?|C|3|Fermare l'addetto fino a formazione e DPI.|artt. 71 e 77
Chi lavora in pianta ha l'abilitazione per le funi?|D|3|Fermare l'addetto non abilitato.|art. 116
Linee elettriche vicine sono verificate?|C|4|Sospendere vicino alle linee.|art. 117
Pietre e schegge non possono colpire terzi?|C|3|Delimitare o schermare l'area.|PSC
#mi|Controlli trasversali|Controllo maestranze e tesserini|maestranz|tesserin|cartellin|badge|presenze
Tutti i presenti sono nell'elenco dell'impresa autorizzata?|C|3|Allontanare i non autorizzati e trasmettere i documenti.|artt. 90 e 97
Tutti hanno la tessera con foto, dati, datore di lavoro, data di assunzione e, se in subappalto, autorizzazione?|C|2|Fornire il tesserino mancante.|artt. 18, 20 e 26, L. 136/2010 art. 5
L'idoneità sanitaria di ciascuno è valida?|D|3|Fermare i lavoratori con idoneità scaduta fino al rinnovo.|artt. 18 e 41
La formazione è valida per la mansione svolta?|D|3|Allontanare dalla mansione chi non è formato.|art. 37
Il preposto di ogni impresa è presente e indicato?|C|3|Indicare il preposto e garantirne la presenza.|artt. 18, 19 e 26
La patente a crediti dell'impresa è attiva?|D|3|Trasmettere la prova della patente attiva.|art. 27
#if|Controlli trasversali|Interferenze tra imprese|interferen|coordinament|sovrappos|contemporane|subappalt
Le imprese presenti sono quelle previste dal cronoprogramma?|D|2|Aggiornare il cronoprogramma e trasmetterlo al CSE.|artt. 92 e 100
Nessuno lavora sotto altre lavorazioni?|C|4|Fermare la lavorazione inferiore e sfalsare tempi o zone.|art. 92, PSC
I POS delle nuove imprese sono verificati prima dell'ingresso?|D|3|Vietare l'inizio fino alla verifica del POS.|artt. 92 e 101
L'affidataria controlla davvero i subappaltatori?|D|3|Trasmettere le evidenze di verifica dell'affidataria.|art. 97
Le attrezzature comuni hanno un responsabile?|D|2|Definire responsabile e regole d'uso.|art. 92, All. XV
PSC e POS sono a disposizione dei rappresentanti dei lavoratori per la sicurezza?|D|2|Mettere PSC e POS a disposizione dei rappresentanti.|artt. 92 e 100
#em|Controlli trasversali|Emergenze, primo soccorso e antincendio|(?<!illuminazione )(?<!illuminazione di )emergenz|primo soccorso|estintor|evacuaz|barella
Gli addetti a primo soccorso e antincendio sono presenti e formati?|D|3|Garantire la presenza di addetti formati.|artt. 43 e 45, D.M. 388/03, D.M. 2/9/2021
Gli estintori sono in numero giusto, visibili e revisionati?|C|2|Revisionare o sostituire tutti gli estintori scaduti.|art. 46
La cassetta di pronto soccorso è completa?|C|2|Reintegrare il contenuto.|D.M. 388/03
L'ambulanza può arrivare e il punto di incontro è indicato?|C|3|Liberare l'accesso e segnalare il punto di incontro.|PSC
I numeri di emergenza sono esposti?|C|1|Esporre i numeri di emergenza.|PSC
#ch|Controlli trasversali|Sostanze chimiche e polveri di silice|chimic|solvent|silice|\bcolle\b|disarmant|additiv
Le schede di sicurezza sono in cantiere e aggiornate?|D|2|Trasmettere le schede dei prodotti in uso.|art. 227
I prodotti sono quelli dichiarati nel POS?|D|2|Aggiornare il POS o rimuovere i prodotti.|All. XV
I contenitori sono etichettati e chiusi?|C|2|Etichettare o smaltire i contenitori.|artt. 224 e 227
La polvere di silice è ridotta con acqua o aspirazione?|C|3|Attivare l'abbattimento alla fonte.|artt. 236 e 237
I DPI sono quelli indicati nelle schede?|C|2|Fornire i DPI indicati.|artt. 77 e 225
#ca2|Controlli trasversali|Caldo, freddo e maltempo|(?<!a )\bcaldo\b|ondata|worklimate|maltempo|\bvento\b|pioggia|\bneve\b|\bgelo\b|(?<!para)fulmin
Il livello di rischio caldo del giorno è stato verificato?|D|2|Consultare la mappa di rischio e registrare l'esito.|ordinanze regionali, POS
Gli orari vietati dall'ordinanza sono rispettati?|C|3|Sospendere i lavori vietati.|ordinanza regionale
Acqua, ombra e pause sono garantite?|C|3|Predisporre acqua, zona d'ombra e pause.|art. 180, POS
Con vento forte sono fermi gru, quota e montaggi?|C|4|Sospendere le lavorazioni esposte.|All. VI, art. 111
Dopo il maltempo scavi e ponteggi sono ricontrollati?|C|3|Verificare prima di riprendere.|artt. 118 e 137
#nt|Controlli trasversali|Lavoro notturno e illuminazione|notturn|\bnotte\b|scarsa illumin
L'illuminazione copre aree di lavoro e percorsi?|C|3|Integrare l'illuminazione prima di proseguire.|All. XIII
I lavoratori notturni hanno l'idoneità?|D|2|Trasmettere le idoneità al lavoro notturno.|D.Lgs. 66/03, art. 14
Soccorso e preposto sono garantiti di notte?|D|3|Garantire addetti e preposto nel turno.|artt. 19 e 45
La squadra ha alta visibilità?|C|3|Far indossare l'alta visibilità.|art. 77
Turni e riposi sono rispettati?|D|2|Riorganizzare i turni.|D.Lgs. 66/03
#kst|Demolizioni e bonifiche|Strip-out e rimozioni|strip|rimozion(?!e cantiere)|disfaciment|rimozione allestiment
Gli impianti nella zona sono scollegati e verificati?|C|4|Fermare le rimozioni e sezionare gli impianti.|artt. 82 e 83
I materiali sospetti (amianto, fibre, piombo) sono stati analizzati?|D|3|Sospendere la rimozione fino all'esito delle analisi.|artt. 223 e 248
Ciò che si rimuove non sostiene altre parti?|C|4|Fermare la rimozione fino alla verifica strutturale.|art. 150
La zona sotto e intorno è interdetta?|C|3|Delimitare la zona di rimozione.|art. 154
Gli elementi pesanti sono calati e non lasciati cadere?|C|4|Fermare le rimozioni e usare mezzi di calo.|art. 153
Le macerie escono ogni giorno senza sovraccaricare i solai?|C|3|Alleggerire i solai e programmare lo smaltimento.|art. 153, progetto
#kra|Restauro|Restauro di dipinti murali, stucchi e superfici decorate|dipint|affresc|stucch|superfici intonacate|velinatur|decorat[aei]\b|carta da parati|finto bugnato|opere da restauratore|opere di restauro|restauro (interno|specialistico)|\bres restauro
Chi esegue è un restauratore qualificato?|D|3|Trasmettere la qualifica degli operatori.|D.Lgs. 42/2004, art. 29
Solventi e consolidanti hanno scheda di sicurezza e aerazione?|C|3|Aerare o aspirare e trasmettere le schede dei prodotti.|artt. 225 e 227
Il piano di lavoro è completo e all'altezza giusta?|C|4|Fermare il lavoro e completare il ponte.|artt. 122 e 126
Solventi infiammabili e lampade sono tenuti lontani?|C|3|Allontanare gli inneschi e ridurre le scorte.|art. 46
Guanti, occhiali e filtri sono quelli indicati nelle schede?|C|2|Fornire i DPI indicati nelle schede.|artt. 77 e 225
Chi lavora a braccia alzate ha pause e rotazione?|D|1|Organizzare pause e rotazione.|art. 28
#krp|Restauro|Restauro di pietra, laterizi e intonaci storici|lapide|laterizi|\bpietra\b.*(puli|resta)|beola|cornice|cornicion|bugnat|intonac.*(consolid|integraz)|cornicion|rappezzo|elementi (di|in) (cemento|cls|calcestr)|gradini|restauro esterno|risanamento muratur|zoccolatur
Le parti pericolanti sono state messe in sicurezza prima di lavorarci sotto?|C|4|Interdire la zona e rimuovere o fissare le parti instabili.|art. 95, PSC
La pulitura (acqua, microsabbia, laser) ha area schermata e DPI?|C|3|Schermare l'area e fornire DPI adatti alla tecnica.|artt. 77 e 217, PSC
La polvere di silice è aspirata o abbattuta?|C|3|Lavorare a umido o con aspirazione.|artt. 236 e 237
Biocidi e resine sono usati secondo la scheda?|D|2|Trasmettere le schede e adeguare DPI e aerazione.|artt. 225 e 227
Il ponteggio regge i materiali e non è sovraccarico?|C|3|Alleggerire gli impalcati.|art. 124, PiMUS
Sotto non passa nessuno?|C|4|Interdire il passaggio o installare la mantovana.|PSC
#krm|Restauro|Restauro di metalli, ghisa e ferro battuto|ferro battuto|ghisa|inferriat|\bmetalli\b|operazioni protezione|griglie di aeraz
Le vecchie vernici sono state controllate per il piombo?|D|3|Sospendere carteggiatura e fiamma fino alle analisi.|artt. 223 e 235
La rimozione della vernice è con aspirazione e senza dispersione?|C|3|Usare aspirazione e confinare l'area.|artt. 225 e 237
Gli elementi smontati sono sostenuti prima di togliere i fissaggi?|C|4|Fermare lo smontaggio e sostenere gli elementi.|POS
Se si salda sul posto, c'è il controllo antincendio?|C|3|Attivare permesso di lavoro a caldo ed estintore.|art. 46
Dove si toglie un parapetto c'è subito una protezione provvisoria?|C|4|Installare la protezione provvisoria prima della rimozione.|artt. 126 e 146
#krl|Restauro|Restauro di elementi lignei|lignei|listelli|travetti, listelli|trattamento legno
Lo stato delle travi è stato verificato prima di salirci?|D|3|Vietare l'accesso fino alla verifica.|artt. 148 e 150
Antitarlo e impregnanti sono dati con aerazione e filtri?|C|3|Aerare e fornire i filtri adatti.|artt. 225 e 227
La levigatura ha aspirazione delle polveri di legno?|C|2|Collegare l'aspirazione.|artt. 225 e 237
Stracci impregnati e prodotti sono in contenitori metallici chiusi?|C|3|Usare contenitori metallici chiusi.|art. 46
Il piano di lavoro protegge dalla caduta tra le travi?|C|4|Installare un impalcato sotto le travi.|artt. 115 e 148
#kop|Restauro|Protezione e movimentazione di opere d'arte|protezione opere|scultur|movimentazione opere|grandi tele|opere sensibili|spostamento e protezione
Il percorso è libero, illuminato e largo abbastanza?|C|2|Liberare e illuminare il percorso.|art. 108
Peso e ingombro sono noti e i mezzi sono adatti?|D|3|Definire peso, mezzi e numero di addetti.|art. 168
Le opere restano separate dalle altre lavorazioni?|C|3|Sfalsare le lavorazioni o proteggere le opere.|art. 92, PSC
Le protezioni montate non ostacolano vie di fuga ed estintori?|C|3|Liberare vie di fuga ed estintori.|artt. 43 e 46
I materiali di protezione sono resistenti al fuoco?|D|2|Sostituire i materiali o aggiungere misure antincendio.|art. 46, PSC
#kas|Restauro|Assistenze murarie, tracce e forometrie|(?<!igienico.)assistenz|tracce|traccia|incass|forometri|lavorazioni complementari|scanalat
Cavi e tubi nascosti sono stati individuati prima di forare?|C|4|Fermare la foratura e tracciare gli impianti.|artt. 82 e 83
Il taglio non indebolisce muri portanti o travi?|D|3|Acquisire il benestare della Direzione Lavori.|progetto
Scanalatore e trapano hanno aspirazione e ripari?|C|3|Collegare l'aspirazione e ripristinare i ripari.|artt. 71 e 237
Dall'altra parte del foro non c'è nessuno?|C|3|Interdire la zona di uscita.|PSC
I fori nei solai sono chiusi subito?|C|4|Chiudere o proteggere i fori.|art. 146
#kfo|Terra e fondazioni|Fondazioni superficiali e magrone|fondazion[ei] superficial|\bfondazioni\b|strutture in fondazione|opere in fondazione|magron|plint|cordol[io] in c
Le pareti dello scavo sono ancora stabili durante il lavoro in fondazione?|C|4|Far uscire gli addetti e mettere in sicurezza le pareti.|art. 119
Chi lavora in fondo ha una via di uscita rapida?|C|3|Aggiungere scale o rampe.|artt. 108 e 113
I ferri di ripresa sono protetti?|C|2|Installare i cappellotti.|PSC e POS
L'autobetoniera resta lontana dal ciglio?|C|4|Arretrare il mezzo e segnalare il limite.|artt. 118 e 120
L'acqua nello scavo è allontanata con pompe elettricamente sicure?|C|3|Usare pompe idonee e protette.|art. 80
#kvs|Terra e fondazioni|Vespaio aerato e igloo|vespaio|igloo
Gli elementi montati ma non gettati sono interdetti al passaggio?|C|3|Delimitare l'area e usare passerelle.|PSC, POS
Se si lavora sotto o dentro il vespaio, è trattato come spazio confinato?|C|4|Vietare l'accesso fino a valutazione e procedura.|art. 121, D.P.R. 177/11
Le aperture di aerazione sono presenti prima della chiusura?|C|3|Aprire l'aerazione prima di proseguire.|progetto
Il bordo verso il vuoto è protetto prima del getto?|C|4|Installare i parapetti prima del getto.|art. 126
Il getto è distribuito senza accumuli?|C|2|Distribuire il getto in strati.|progetto, POS
#kms|Terra e fondazioni|Muri di sostegno e drenaggi|muri di sostegno|muro di contenimento|muri contro|drenagg|\bmuri\b
Il fronte dietro il muro è stabile durante i lavori?|C|4|Interdire la zona e stabilizzare il fronte.|art. 119
La cassaforma è controventata contro ribaltamento e spinta?|C|4|Fermare il getto e completare i controventi.|art. 144, POS
Il ponte di getto ha parapetto?|C|4|Installare il ponte di getto completo.|artt. 126 e 115
Il reinterro parte solo quando il muro può resistere?|D|3|Attendere il benestare della Direzione Lavori.|progetto
Tra muro e scarpata nessuno lavora da solo o senza uscita?|C|3|Garantire un secondo addetto e una via di uscita.|art. 118, PSC
#kpz|Terra e fondazioni|Pozzetti, vasche e scarichi|pozzett|vasca di raccolta|vasche|\bvasca\b|laminazione|acque nere|acque piovane|acque meteoric|scarico
Chi entra in pozzetti o vasche ha procedura per spazi confinati?|C|4|Vietare l'accesso fino a valutazione e procedura.|art. 121, D.P.R. 177/11
L'aria è misurata prima di entrare nella rete esistente?|C|4|Far uscire gli addetti e misurare l'aria.|art. 121, D.P.R. 177/11
Il rischio biologico delle acque nere è gestito con DPI e igiene?|C|3|Fornire DPI e punti di lavaggio.|artt. 271 e 272
I pozzetti aperti sono coperti o recintati?|C|4|Coprire o recintare subito.|art. 146
Il calo di pozzetti e vasche avviene senza persone sotto?|C|4|Fermare il calo e allontanare gli addetti.|All. VI
#kfm|Strutture|Strutture portanti in muratura|strutture (verticali|orizzontali) in muratura|muratura portante|\bvolt[ae]\b
Le parti in lavorazione sono puntellate come da progetto?|C|4|Fermare il lavoro e puntellare.|progetto, PSC
Si interviene per piccoli tratti alternati?|C|4|Ripristinare la sequenza di progetto.|progetto
Le lesioni sono controllate con riscontri?|D|3|Installare i riscontri e registrare le letture.|PSC
Il piano di lavoro è adatto a materiali e altezza?|C|3|Adeguare il ponte di lavoro.|artt. 124 e 126
Sopra e sotto non ci sono altre lavorazioni?|C|4|Sfalsare le lavorazioni.|art. 92
#kmx|Strutture|Strutture miste e solai collaboranti|strutture orizzontali mist|solai? mist|collaborant|connettori
La lamiera è fissata prima di camminarci?|C|4|Vietare il passaggio sulla lamiera non fissata.|artt. 115 e 148
Sotto la posa ci sono reti o area interdetta?|C|4|Installare le reti o interdire l'area.|artt. 115 e 146
La saldatura dei connettori ha protezione da scintille e fumi?|C|3|Proteggere dalle scintille e aspirare i fumi.|artt. 46 e 217
I puntelli intermedi previsti sono in opera prima del getto?|C|4|Sospendere il getto e completare i puntelli.|art. 142, progetto
I pacchi di lamiera sono appoggiati sulle travi e legati?|C|3|Riposizionare e legare i pacchi.|progetto, POS
#krs|Strutture|Rinforzo di solai e strutture esistenti|rinforzi? struttur|rinforzo (strutt|solai)|strutture di rinforzo|giunti e opere|consolidamento rinforzo
La portata del solaio esistente è stata verificata?|D|3|Vietare carichi e accesso fino alla verifica.|art. 148, progetto
Sotto il solaio la zona è libera e puntellata?|C|4|Interdire il piano sotto e puntellare.|progetto, PSC
Resine e fibre sono usate con aerazione, guanti e filtri?|C|3|Aerare e fornire DPI adatti.|artt. 225 e 227
Perforazioni e inghisaggi evitano impianti nascosti?|C|3|Tracciare gli impianti prima di forare.|art. 82
Il materiale è portato poco alla volta?|C|3|Ridurre e distribuire i carichi.|progetto
#ksc|Strutture|Scale, rampe e collegamenti verticali|\bscal[ae]\b(?! mobil)(?!.*portatil)|rampa|rampe|collegamenti vertical|collegamento vertical|connettiv[io] vertical
I lati aperti di rampe e pianerottoli hanno parapetto?|C|4|Installare i parapetti provvisori.|artt. 126 e 147
La scala in costruzione è chiusa al passaggio?|C|3|Chiudere l'accesso e indicare il percorso alternativo.|art. 147
Il vano scala è protetto a ogni piano?|C|4|Proteggere il vano a ogni piano.|art. 146
Le rampe metalliche restano in tiro fino al fissaggio?|C|4|Non sganciare prima del fissaggio.|POS, All. VI
C'è sempre una via di uscita alternativa dal piano?|C|3|Garantire una seconda via di uscita.|artt. 43 e 108
#kpa|Finiture|Parapetti, ringhiere e opere da fabbro|ringhier|parapett|opere da fabbro|carpenterie leggere
Durante la posa la protezione provvisoria resta fino al fissaggio?|C|4|Ripristinare la protezione provvisoria.|artt. 126 e 146
Chi lavora sul bordo è agganciato?|C|4|Fermare l'addetto fino all'aggancio.|art. 115
Gli ancoranti chimici hanno rispettato il tempo di presa?|D|3|Vietare l'uso del parapetto fino alla presa completa.|scheda del produttore
Sotto il bordo la zona è interdetta?|C|3|Interdire la zona sottostante.|PSC
Saldature e tagli hanno controllo antincendio?|C|3|Attivare permesso ed estintore.|art. 46
#kcp|Ponteggi e quota|Coperture provvisorie, impalcati e opere provvisionali|copertura provvisoria|struttura provvisional|\bteli\b|impalcati\b|opere provvisional|castello di carico
C'è un progetto con verifica al vento e alla neve?|D|3|Sospendere e trasmettere il progetto firmato.|art. 133
Zavorre e ancoraggi corrispondono al progetto?|C|4|Interdire l'area e ripristinare zavorre e ancoraggi.|art. 133, progetto
Il montaggio è fatto da squadra formata con PiMUS?|D|3|Trasmettere PiMUS e attestati.|art. 136
Teli e lamiere sono fissati e controllati dopo il vento?|C|3|Verificare e fissare i teli.|art. 137
La portata degli impalcati è indicata e rispettata?|C|3|Esporre la portata e ridurre i carichi.|art. 124, All. XVIII
#kis|Finiture|Isolanti e coibentazioni interne|isolant|isolament|coibent
Le fibre minerali sono tagliate con filtri, guanti e occhiali?|C|2|Fornire i DPI e ridurre la polvere.|artt. 77 e 225
I pannelli combustibili sono lontani da saldature e fiamme?|C|3|Separare isolanti e lavori a caldo.|art. 46
Schiume e colle sono usate con aerazione?|C|3|Aerare i locali.|art. 225
In quota si usa un ponte idoneo e non la scala?|C|3|Sostituire la scala con ponte o trabattello.|artt. 111 e 113
Le scorte al piano sono limitate?|C|2|Ridurre le scorte.|art. 46
#kos|Finiture|Frangisole, oscuranti e schermature|frangisole|oscurant|schermatur|brise|tapparell
I pannelli sono fissati prima di sganciarli?|C|4|Non sganciare prima del fissaggio.|POS, All. VI
La posa si ferma con vento oltre il limite?|C|4|Sospendere con vento forte.|All. VI
PLE o ponteggio permettono di lavorare senza sporgersi?|C|4|Adeguare la posizione di lavoro.|artt. 111 e 115
L'area sottostante è interdetta?|C|4|Interdire l'area.|PSC
Il ponteggio non è stato modificato per far passare i pannelli?|C|3|Ripristinare il ponteggio come da disegno.|artt. 134 e 136
#kar|Finiture|Arredi, sanitari e allestimenti|arred|sanitari\b|allestimento intern|attrezzatura interna
La movimentazione dei pezzi pesanti è fatta con ausili?|C|2|Fornire carrelli e ventose.|art. 168
Cavi e tubi sono individuati prima di fissare a parete?|C|3|Tracciare gli impianti prima di forare.|art. 82
L'acqua è chiusa durante i collegamenti?|C|2|Intercettare la rete.|POS
Imballi e cartoni sono portati via ogni giorno?|C|2|Rimuovere gli imballi.|art. 46
I montatori sono autorizzati e coordinati con le altre imprese?|D|3|Verificare autorizzazione e POS prima dell'ingresso.|artt. 26, 92 e 101
#kcb|Impianti|Cabine di trasformazione|cabin[ae] di trasform|cabina (mt|elettric)|trasformator
L'impianto è fuori servizio, bloccato e a terra prima del lavoro?|C|4|Sospendere fino alla messa in sicurezza scritta.|artt. 82 e 83
Gli addetti hanno la qualifica per la media tensione?|D|3|Allontanare chi non è qualificato.|art. 82, CEI 11-27
Il trasformatore è movimentato con piano di sollevamento e portata verificata?|D|3|Trasmettere piano e verifica del pavimento.|All. VI
Il locale è chiuso a chiave e segnalato?|C|3|Chiudere e segnalare il locale.|artt. 80 e 163
La prima messa in tensione è comunicata a tutte le imprese?|D|3|Sospendere e avvisare tutte le imprese.|art. 92
#kqu|Impianti|Quadri elettrici e gruppi di continuità|quadri? elettric(?!.*cantiere)|gruppi di continuit|\bups\b|batterie(?! uta)
Il quadro è senza tensione, bloccato e verificato?|C|4|Fermare il lavoro e sezionare.|artt. 82 e 83
Le batterie del gruppo di continuità sono considerate parti sempre attive?|D|3|Applicare la procedura per parti attive.|artt. 82 e 83, CEI 11-27
Il locale batterie è aerato e senza inneschi?|C|3|Aerare ed eliminare gli inneschi.|artt. 289 e 290
Le prove sono fatte da persone qualificate con area interdetta?|C|4|Interdire l'area e impiegare personale qualificato.|art. 82, CEI 11-27
La movimentazione del quadro evita ribaltamento e schiacciamento?|C|3|Usare mezzi adatti e vincolare il quadro.|art. 168, All. VI
#ksp|Impianti|Rilevazione, dati, audio, sicurezza e supervisione|rilevazion|diffusione sonora|dati/fonia|fonia|impianti dati|tv.sat|videocitof|dati e fonia|telecomunicaz|antintrusion|videosorv|telecamer|impianto (di )?sicurezza|controllo accessi|supervisione|\bbms\b
Si lavora lontano da linee in tensione negli stessi passaggi?|C|3|Sezionare le linee vicine.|artt. 82 e 83
In quota si usano trabattello o PLE e non scale per lavori lunghi?|C|3|Sostituire la scala.|artt. 111 e 113
La foratura è con aspirazione e senza colpire impianti?|C|2|Aspirare e tracciare gli impianti.|artt. 82 e 237
Le prove di allarme e avviamento sono annunciate alle altre imprese?|D|3|Avvisare le imprese prima delle prove.|art. 92
Se l'impianto esistente viene escluso, c'è una sorveglianza sostitutiva?|D|3|Non escludere l'impianto senza misura sostitutiva.|artt. 43 e 46
#kte|Impianti|Impianto di terra e parafulmini|impianto di (messa a )?terra(?!.*cantiere)|nodi equipotenzial|parafulmin|\blps\b|scaricator|protezioni elettriche
Lo scavo o l'infissione dei dispersori evita i sottoservizi?|D|3|Tracciare i sottoservizi prima di procedere.|PSC
La terra esistente non viene scollegata mentre l'impianto è in uso?|C|4|Ripristinare subito il collegamento.|artt. 80 e 82
In copertura ci sono protezione del bordo o ancoraggio?|C|4|Fermare il lavoro fino alla protezione.|art. 115
Con temporali in arrivo il lavoro si ferma?|C|4|Sospendere i lavori all'aperto.|PSC
La saldatura alluminotermica ha area libera e DPI?|C|3|Delimitare l'area e fornire i DPI.|artt. 46 e 77
#kvr|Impianti|Climatizzazione VRV e gas refrigeranti|\bvrv\b|\bvrf\b|refrigerant|split
Chi maneggia il gas refrigerante è certificato?|D|3|Trasmettere la certificazione F-gas.|D.P.R. 146/2018
La brasatura è fatta con permesso, estintore e tubo senza gas?|C|4|Fermare la brasatura e svuotare il circuito.|art. 46, POS
I locali sono aerati contro l'accumulo di gas?|C|4|Aerare e controllare l'aria.|POS, manuale d'uso
Le bombole sono in piedi, legate e all'ombra?|C|3|Vincolare e spostare le bombole.|All. VI
Le unità esterne sono montate con bordo protetto e carico guidato?|C|4|Proteggere il bordo e guidare il carico.|art. 115, All. VI
La prova in pressione usa azoto con riduttore e area libera?|C|4|Usare azoto con riduttore e interdire l'area.|POS
#kce|Impianti|Centrali tecnologiche e locali tecnici|\bcentrali\b|centrale (termo|frigo|ventil|idric|tecnolog)|montaggio c\.t|locali tecnici|sollevamento acque
Il percorso delle macchine pesanti regge il carico?|D|3|Verificare portata e percorso.|progetto
Le macchine non possono avviarsi durante i collegamenti?|C|4|Sezionare e bloccare le alimentazioni.|art. 71, All. VI
Nello stesso locale lavora una sola squadra per volta?|C|3|Sfalsare le squadre.|art. 92
Saldatura e taglio hanno aerazione ed estintore?|C|3|Aerare e posizionare l'estintore.|artt. 46 e 225
L'uscita dal locale resta libera?|C|3|Liberare l'uscita.|artt. 43 e 108
#kid|Impianti|Impianto idronico, idrico e sanitario|idronic|adduzione idric|idrico|idrico.?sanitar
Saldatura e brasatura hanno permesso ed estintore?|C|3|Attivare permesso ed estintore.|art. 46
La rete esistente è intercettata e svuotata prima del taglio?|C|3|Intercettare e svuotare la rete.|POS
Acqua e quadri elettrici sono tenuti separati?|C|4|Allontanare o proteggere le parti elettriche.|art. 80
La prova in pressione ha area libera e valvola di sicurezza?|C|4|Interdire l'area e installare la valvola.|POS
Tubi e apparecchi pesanti sono alzati con ausili?|C|2|Usare elevatori e carrelli.|art. 168
#kai|Impianti|Antincendio: idranti, gas e pressurizzazione|idrant|antincendio (a gas|aer|areo)|sprinkler|pressurizzaz|antincendio
La prova in pressione ha area interdetta e tubi fissati?|C|4|Interdire l'area e completare gli staffaggi.|POS
Le bombole di gas estinguente sono bloccate e con cappuccio?|C|4|Vincolare le bombole e rimettere i cappucci.|All. VI
La scarica automatica è esclusa quando ci sono persone nel locale?|C|4|Far uscire tutti ed escludere la scarica.|POS, manuale d'uso
Se l'impianto esistente è fermo, c'è una misura sostitutiva scritta?|D|3|Attivare la misura sostitutiva.|artt. 43 e 46
Le saldature sui collettori hanno permesso ed estintore?|C|3|Attivare permesso ed estintore.|art. 46
#kft|Coperture|Impianto fotovoltaico|fotovolt|\bftv\b|pannelli solar
La copertura regge pannelli, zavorre e persone?|D|3|Vietare l'accesso fino alla verifica.|art. 148, progetto
C'è protezione del bordo e dei lucernari?|C|4|Installare le protezioni.|artt. 115 e 148
I connettori non vengono aperti sotto carico?|C|4|Sezionare prima di aprire i connettori.|artt. 82 e 83
Il sollevamento dei pallet è sospeso con vento?|C|4|Sospendere i sollevamenti.|All. VI
Esiste una procedura per i pannelli sempre in tensione alla luce?|D|3|Trasmettere la procedura.|art. 82, CEI 11-27
#kcv|Terra e fondazioni|Cavidotti e linee interrate|cavidott[oi](?! incass)|conduttur[ae] elettric|linee interrate
Le reti esistenti sono tracciate a terra?|D|3|Tracciare le reti prima dello scavo.|PSC
La trincea è stabile e protetta?|C|4|Armare o recintare la trincea.|artt. 118 e 119
Durante il tiro dei cavi nessuno sta sulla linea di tiro?|C|3|Interdire la linea di tiro.|POS
I cavi esistenti sono considerati in tensione fino a prova contraria?|C|4|Fermare il lavoro e verificare l'assenza di tensione.|artt. 82 e 83
Le bobine sono bloccate?|C|3|Bloccare le bobine.|POS
#kpi|Infrastrutture|Pubblica illuminazione, pali e torri faro|pubblica illuminaz|torre faro|torri faro|pali per|apparecchi illuminanti
Il palo è agganciato alla gru prima di allentare i bulloni?|C|4|Fermare lo smontaggio e agganciare il palo.|POS, All. VI
Linee aeree e alberi vicini sono a distanza sicura?|C|4|Fermare la manovra.|art. 117
La linea è sezionata e bloccata?|C|4|Sezionare la linea.|artt. 82 e 83
L'area di ribaltamento è interdetta?|C|4|Interdire l'area pari all'altezza del palo.|PSC
Chi lavora in cestello è formato e agganciato?|C|4|Fermare l'addetto non agganciato o non formato.|artt. 73 e 115
#ksd|Infrastrutture|Sovrastruttura stradale, scarifica e taglio asfalto|taglio (di |dell.)?asfalto|strato di usura|manto di usura|fondazione stradale|sede stradale|opere stradali|scarific|rilevato stradal
Nessuno lavora a piedi vicino a fresa, rullo e finitrice?|C|4|Allontanare i pedoni dai mezzi.|artt. 108 e 71
La tagliasfalto ha carter e acqua?|C|3|Ripristinare carter e acqua.|art. 71, All. V
L'area è separata dal traffico e dai parcheggi in uso?|C|4|Ripristinare la separazione.|D.I. 22/1/2019, PSC
I mezzi in retromarcia hanno avvisatore e moviere?|C|3|Impiegare il moviere e ripristinare l'avvisatore.|PSC
Con il bitume caldo si usano guanti e abiti adatti?|C|2|Fornire i DPI per il calore.|art. 77
#kcm|Infrastrutture|Cordoli, marciapiedi e pavimentazioni esterne|cordoli(?! in c)|marciapied|zanell|autoblocc|pavimentazion|opere d.arte strad|pavimenti drenanti|percorsi|dissuasor
I cordoli sono posati con pinza e non a mano?|C|2|Usare pinze e mezzi di posa.|art. 168
Il taglio è a umido o con aspirazione?|C|3|Tagliare a umido.|artt. 236 e 237
La piastra vibrante è usata a turni?|D|2|Definire turni per le vibrazioni.|artt. 201-203
Il percorso dei pedoni è protetto e senza gradini nascosti?|C|3|Ripristinare un percorso sicuro.|PSC
Pallet e materiali non occupano strada e uscite?|C|2|Spostare i materiali.|art. 108
#kso|Infrastrutture|Segnaletica stradale orizzontale e verticale|segnaletica (orizz|vertic)
Il cantiere mobile ha mezzo di protezione e preavviso?|C|4|Fermare i lavori fino alla protezione.|D.M. 10/7/2002
Gli addetti hanno formazione e alta visibilità?|C|3|Impiegare solo addetti formati e visibili.|D.I. 22/1/2019
Vernici e solventi sono lontani da fiamme e con scheda?|C|2|Separare i prodotti e trasmettere le schede.|artt. 46 e 227
Lo scavo dei plinti evita i sottoservizi?|D|3|Tracciare i sottoservizi.|PSC
La zona fresca è protetta dal passaggio?|C|1|Delimitare la zona.|PSC
#kvp|Infrastrutture|Opere a verde, piante e irrigazione|opere a verde|piantumaz|messa a dimora|tappeto erboso|lavorazioni del terreno|irrigaz|\bpiante\b
Le piante grandi sono sollevate con mezzi e fasce adatti?|C|3|Usare mezzi e accessori idonei.|All. VI
Le buche aperte sono segnalate?|C|2|Segnalare o coprire le buche.|art. 146, PSC
Motozappa e trattorini hanno protezioni e operatore formato?|C|3|Fermare la macchina fino al ripristino.|artt. 71 e 73
Concimi e fitosanitari hanno scheda e operatore abilitato?|D|3|Trasmettere schede e abilitazione.|artt. 225 e 227, D.Lgs. 150/2012
Le altre imprese hanno finito i passaggi con i mezzi nell'area?|C|2|Coordinare i passaggi.|art. 92
#kre|Infrastrutture|Recinzioni, cancelli e arredo urbano definitivi|nuova recinzione|recinzioni e cancell|recinzione metallica|basamento recinzion|arredo urbano|cancellat|arredi e recinzion
I cancelli sono vincolati contro la caduta durante la posa?|C|4|Sostenere il cancello fino al fissaggio completo.|POS
Il cancello motorizzato resta scollegato fino al collaudo?|C|4|Scollegare l'alimentazione.|art. 71
Dove si toglie la vecchia recinzione l'area resta chiusa?|C|3|Installare una recinzione provvisoria.|art. 109
Gli scavi per i pali evitano i sottoservizi?|D|3|Tracciare i sottoservizi.|PSC
I pannelli sono movimentati con guanti e in due?|C|2|Organizzare la movimentazione.|artt. 77 e 168
#kgm|Mezzi e attrezzature|Montaggio e smontaggio gru a torre|(montaggio|smobilizzo|smontaggio)[a-z ]*\bgru\b
La squadra di montaggio è specializzata e segue il manuale?|D|3|Fermare il montaggio e trasmettere qualifiche e procedura.|art. 71
Il terreno per l'autogrù di servizio è verificato?|D|3|Fermare la manovra fino alla verifica.|art. 71, All. VI
Gli addetti in quota sono agganciati?|C|4|Fermare gli addetti non agganciati.|art. 115
Il vento è sotto il limite per il montaggio?|C|4|Sospendere il montaggio.|manuale d'uso
L'area è interdetta a tutte le imprese?|C|4|Allontanare le altre imprese.|art. 92, PSC
A fine montaggio ci sono dichiarazione e prove?|D|3|Vietare l'uso fino a dichiarazione e prove.|art. 71
#kic|Area e logistica|Impianti idrici e servizi di cantiere|impianto idrico (del|dei|di) (servizi|cantiere)|impianti di servizio del cantiere|impianti fissi
L'acqua potabile è separata da quella di lavorazione e segnalata?|C|2|Separare e segnalare le reti.|All. XIII
Lo scarico dei servizi è collegato o svuotato regolarmente?|D|2|Attivare collegamento o svuotamento.|All. XIII
Le tubazioni sono protette dai mezzi e dal gelo?|C|2|Interrare o proteggere le tubazioni.|PSC
Le prese vicino all'acqua sono protette?|C|3|Proteggere o spostare le prese.|art. 80
#ksi|Area e logistica|Spostamento sottoservizi e linee esistenti in esercizio|spostamento (di |dei )?sottoserv|by.?pass|impianti esistenti|sottoservizi esistenti|deviazione (di |delle )?(linee|reti)
Il gestore della rete ha dato indicazioni scritte?|D|3|Non iniziare lo spostamento senza indicazioni scritte del gestore.|PSC
La linea vecchia è stata disattivata con conferma scritta prima del taglio?|C|4|Fermare il taglio fino alla conferma scritta.|artt. 82 e 83, PSC
Le linee ancora attive sono segnate a terra e protette dai mezzi?|C|4|Tracciare e proteggere le linee attive.|PSC
Se si interrompe l'antincendio, c'è una misura sostitutiva scritta?|D|3|Attivare la misura sostitutiva prima dell'interruzione.|artt. 43 e 46
Chi usa gli edifici vicini è stato avvisato dell'interruzione?|D|2|Avvisare gli utenti con date e orari.|PSC
Vicino alle linee si scava a mano o con assistenza a terra?|C|4|Fermare il mezzo e proseguire a mano.|PSC, POS
#kbg|Terra e fondazioni|Basamento e plinto della gru|plinto (della |di )?gru|basamento (della |di )?gru|fondazione (della |di )?gru
Esiste il calcolo del plinto firmato, con i carichi del costruttore?|D|3|Vietare il montaggio della gru fino al calcolo.|manuale d'uso, progetto
La portata del terreno è stata verificata?|D|3|Trasmettere la verifica geotecnica.|progetto
Il calcestruzzo ha raggiunto la resistenza richiesta prima del montaggio?|D|3|Attendere l'esito delle prove.|progetto
Lo scavo del plinto è protetto e lontano da altri scavi aperti?|C|3|Proteggere lo scavo e verificare le distanze.|art. 119
I tirafondi sono del tipo indicato e posati con dima?|D|3|Trasmettere certificati e verifica di posa.|manuale d'uso
L'acqua non ristagna sul basamento?|C|2|Ripristinare il drenaggio.|manuale d'uso
#krv|Demolizioni e bonifiche|Rinvenimenti e materiali imprevisti|rinvenut|rinveniment|maggiori quantit|materiale imprevisto|materiali imprevisti
Il lavoro nella zona è stato fermato e l'area delimitata?|C|4|Fermare il lavoro e delimitare la zona.|art. 92, PSC
Il materiale è stato analizzato prima di toccarlo?|D|3|Non movimentare il materiale fino alle analisi.|artt. 223 e 248
Il rinvenimento è stato comunicato a Direzione Lavori e committente?|D|2|Inviare la comunicazione scritta.|PSC
Il cumulo è separato, coperto e identificato?|C|2|Separare, coprire e identificare il cumulo.|D.Lgs. 152/2006
PSC e POS sono stati aggiornati se cambia la lavorazione?|D|3|Aggiornare i documenti prima di riprendere.|artt. 92 e 101
#kpm|Finiture|Pareti mobili e vetrate interne|pareti mobili|parete mobile|vetrate interne|pareti vetrate|pareti manovrabili
Le lastre sono su cavalletti stabili e legate?|C|4|Mettere in sicurezza le lastre.|POS
Le lastre pesanti si muovono con ventose o carrelli?|C|3|Usare ventose, carrelli e più addetti.|art. 168
I pannelli sono sostenuti fino al fissaggio completo?|C|4|Sostenere i pannelli fino al fissaggio.|POS
Le vetrate posate sono segnalate con bande visibili?|C|2|Applicare le bande segnaletiche.|All. XIII
Chi maneggia vetro ha guanti e maniche antitaglio?|C|3|Fornire i DPI antitaglio.|art. 77
#kfl|Finiture|Finiture e montaggi finali|opere di finitura|montaggi finali|corpi illuminanti|ritocchi|segnaletica(?! (orizz|vertic|strad|di cant))
Le protezioni provvisorie restano finché non ci sono quelle definitive?|C|4|Ripristinare le protezioni provvisorie.|artt. 126 e 146
In quota si usa trabattello o PLE e non la scala per lavori lunghi?|C|3|Sostituire la scala.|artt. 111 e 113
La linea è sezionata prima di collegare i corpi illuminanti?|C|4|Sezionare e verificare l'assenza di tensione.|artt. 82 e 83
Passaggi e uscite sono liberi da imballi?|C|2|Rimuovere gli imballi.|artt. 43 e 108
Le tante squadre presenti hanno zone e orari distinti?|D|3|Definire zone e orari nel coordinamento.|art. 92
#ksm|Impianti|Scale mobili, montacarichi e piattaforme definitive|scal[ae] mobil[ei]|tappet[io] mobil[ei]|montacarichi(?! da cant)|piattaforma elevatrice
Il percorso e i solai reggono il peso durante l'ingresso in cantiere?|D|3|Fermare l'ingresso fino alla verifica della portata.|progetto, All. VI
Le fosse e i vuoti sono chiusi o recintati?|C|4|Proteggere fosse e vuoti.|art. 146
L'impianto è bloccato elettricamente durante il montaggio?|C|4|Sezionare e bloccare l'alimentazione.|artt. 71 e 82
È vietato usarlo come passaggio o per materiali prima della consegna?|C|3|Chiudere l'accesso e segnalare il divieto.|art. 71
Il carico è guidato e nessuno sta sotto?|C|4|Fermare la manovra e allontanare le persone.|All. VI
#kgs|Impianti|Gas medicali e gas tecnici|gas medical|gas tecnic|ossigeno|vuoto medical|azoto
Tubi e raccordi per ossigeno sono puliti, senza olio né grasso?|C|4|Fermare la posa e sostituire i pezzi contaminati.|norma tecnica di impianto
La brasatura ha permesso, estintore e aerazione?|C|3|Attivare permesso, estintore e aerazione.|art. 46
Bombole piene e vuote sono separate, legate e segnalate?|C|3|Separare e vincolare le bombole.|All. VI
Quando si usa azoto in locali chiusi, l'aria è controllata?|C|4|Aerare e misurare l'ossigeno.|POS, scheda di sicurezza
La prova in pressione ha area libera e responsabile presente?|C|4|Interdire l'area e nominare un responsabile.|POS
Gli addetti hanno la qualifica per la brasatura?|D|3|Trasmettere le qualifiche.|norma tecnica di impianto
#kma|Impianti|Cablaggi, regolazione e collegamento macchine|cablaggio|impianto (di )?regolazione|collegament[oi] macchin|inverter|quadri di regolaz
La macchina è sezionata, bloccata e con cartello prima del collegamento?|C|4|Sezionare, bloccare e segnalare.|artt. 71, 82 e 83
Si sa chi può ridare tensione?|D|3|Nominare per iscritto un solo responsabile.|art. 82, CEI 11-27
Le parti in movimento hanno i ripari montati prima della prova?|C|4|Vietare la prova fino al montaggio dei ripari.|art. 71, All. V
Le prove di avviamento sono comunicate alle altre imprese?|D|3|Avvisare le imprese e interdire l'area.|art. 92
Le parti in tensione restano chiuse quando nessuno ci lavora?|C|4|Chiudere quadri e scatole.|artt. 80 e 83
#ptr|Ponteggi e quota|Ponteggio: modifica o trasformazione|ponteg.*(modific|trasform|adatt|sbalz)|(modific|trasform|adatt)[a-z ]*ponteg
La modifica è nel disegno e nel PiMUS aggiornati?|D|3|Fermare la modifica e aggiornare disegno e PiMUS.|artt. 134 e 136
La modifica è fatta solo dai montatori formati?|C|4|Vietare modifiche a chi non è montatore formato.|art. 136
Gli ancoraggi tolti sono stati sostituiti prima di proseguire?|C|4|Interdire il tratto e ripristinare gli ancoraggi.|art. 136, disegno
Il tratto in modifica è chiuso e segnalato a tutte le imprese?|C|3|Chiudere gli accessi ed esporre il divieto.|art. 136
Se si esce dallo schema tipo, c'è un nuovo calcolo firmato?|D|3|Trasmettere progetto e calcolo prima dell'uso.|art. 133
A fine modifica il ponteggio è stato ricontrollato e riconsegnato?|D|3|Vietare l'uso fino a verifica e riconsegna scritte.|artt. 136 e 137
#psm|Ponteggi e quota|Ponteggio: smontaggio|ponteg.*smont|smont.*ponteg|rimozione (del )?ponteg
Il PiMUS descrive la sequenza di smontaggio?|D|3|Fermare lo smontaggio e completare il PiMUS.|art. 136, All. XXII
Si smonta dall'alto verso il basso, un piano alla volta?|C|4|Fermare lo smontaggio e ripristinare la sequenza.|PiMUS
Gli ancoraggi si tolgono solo quando si arriva al loro piano?|C|4|Fermare lo smontaggio e ripristinare gli ancoraggi.|PiMUS, disegno
Gli elementi sono calati e non gettati?|C|4|Vietare il lancio e usare argano o gru.|PiMUS, All. VI
Gli addetti sono agganciati e formati?|C|4|Fermare chi non è agganciato o non è formato.|artt. 115 e 136
L'area sotto è interdetta?|C|4|Delimitare l'area e allontanare le persone.|art. 136, PSC
Nessun'altra impresa usa ancora il ponteggio?|C|4|Chiudere tutti gli accessi.|art. 92
#pve|Ponteggi e quota|Ponteggio: consegna e verifiche|(verific|consegn|controll|collaud)[a-z ]*ponteg|ponteg.*(verific|consegn|collaud)
A fine montaggio c'è una verifica firmata?|D|3|Vietare l'uso fino alla verifica firmata.|art. 136, All. XIX
Autorizzazione ministeriale, disegno e PiMUS sono in cantiere?|D|3|Trasmettere i documenti mancanti.|art. 134
Chi usa il ponteggio lo ha ricevuto con consegna scritta?|D|2|Formalizzare la consegna alle imprese utilizzatrici.|PSC
Dopo vento forte, urti o lunga sosta è stato ricontrollato?|D|3|Interdire il ponteggio fino al controllo.|art. 137
Le basette sono su appoggio stabile, senza cedimenti?|C|4|Interdire il tratto e ripristinare l'appoggio.|art. 125, All. XVIII
La messa a terra è presente se prevista dalla valutazione?|D|2|Completare la messa a terra o trasmettere la valutazione.|art. 84
#pmt|Ponteggi e quota|Ponteggio: teli, reti e mantovane|(telo|teli|rete|reti|mantovan|cartellon|pubblicit)[a-z ]*ponteg|ponteg.*(telo|teli|\breti?\b|mantovan|cartellon)|mantovan
Il calcolo tiene conto del vento su teli, reti e cartelloni?|D|3|Rimuovere i teli o trasmettere il calcolo firmato.|art. 133
Gli ancoraggi sono stati aumentati come da calcolo?|C|4|Completare gli ancoraggi prima di stendere i teli.|artt. 133 e 134
I teli sono fissati a tutti i montanti e senza strappi?|C|2|Fissare o sostituire i teli.|disegno
La mantovana è sopra tutti i passaggi e gli ingressi?|C|3|Installare la mantovana o chiudere il passaggio.|art. 129
Chi monta i teli è agganciato e formato?|C|4|Fermare l'addetto non agganciato o non formato.|artt. 115 e 136
#ktb|Ponteggi e quota|Trabattello|trabattell|ponte su ruote|ponti su ruote
Il trabattello è completo di parapetti, fermapiede e diagonali?|C|4|Interdire il trabattello fino al completamento.|art. 140
Il libretto è in cantiere e il modello corrisponde?|D|2|Trasmettere il libretto.|art. 140, All. XXIII
Le ruote sono bloccate e gli stabilizzatori montati?|C|3|Bloccare le ruote e montare gli stabilizzatori.|art. 140
L'altezza rispetta il limite del libretto, o è ancorato?|C|4|Interdire l'uso fino ad ancoraggio o riduzione dell'altezza.|art. 140, All. XXIII
Si sposta senza persone né materiali sopra?|C|4|Vietare lo spostamento con persone sopra.|art. 140
Si sale dall'interno, con la botola richiusa?|C|3|Usare la scala interna e chiudere la botola.|libretto
#kca|Ponteggi e quota|Ponti su cavalletti|cavallett
L'impalcato è alto meno di 2 metri?|C|4|Sostituire con ponteggio o trabattello.|art. 139, All. XVIII
Le tavole poggiano su tre cavalletti o rispettano le distanze ammesse?|C|3|Aggiungere un cavalletto o ridurre la distanza.|All. XVIII
Le tavole sono fissate e senza sporgenze eccessive?|C|3|Fissare e riposizionare le tavole.|All. XVIII
Non è montato sopra un ponteggio esterno?|C|4|Rimuovere subito il ponte su cavalletti.|All. XVIII
Vicino a finestre o vuoti c'è un parapetto?|C|4|Installare il parapetto prima dell'uso.|artt. 126 e 146
#kcc|Ponteggi e quota|Castello di carico e piani di sbarco|castell[oi] di carico|pian[oi] di (carico|sbarco)|piazzol[ae] di carico
Il castello è nel progetto del ponteggio con la portata?|D|3|Trasmettere progetto e calcolo.|art. 133
La portata è scritta sul posto e rispettata?|C|3|Esporre la portata e ridurre il carico.|All. XVIII
Il lato di carico ha un parapetto mobile che si richiude?|C|4|Installare il parapetto mobile.|art. 126, All. XVIII
Gli ancoraggi sono rinforzati come da disegno?|C|4|Interdire il castello fino al ripristino.|disegno
Chi riceve il carico è agganciato quando apre il lato?|C|4|Fermare lo scarico fino all'aggancio.|art. 115
#kpp|Ponteggi e quota|Parapetti provvisori|parapett[oi] provvisor|guardacorpo|montaggio parapett
La classe del parapetto è adatta all'inclinazione?|D|3|Trasmettere la scheda e sostituire se non adatto.|UNI EN 13374
Chi lo monta è agganciato?|C|4|Fermare il montaggio fino all'aggancio.|art. 115
Ci sono corrente alto, intermedio e fermapiede?|C|4|Completare il parapetto.|art. 126, All. XVIII
Il passo dei montanti è quello del manuale?|C|3|Ripristinare il passo previsto.|manuale
I fissaggi tengono e il supporto è sano?|C|4|Interdire il bordo e rifare i fissaggi.|manuale
Chi lo toglie lo rimette o chiude la zona?|C|4|Ripristinare subito o interdire la zona.|artt. 126 e 146
#krt|Ponteggi e quota|Reti di sicurezza|reti? di sicurezza|reti? anticadut
Certificato e prova annuale della rete sono validi?|D|3|Sostituire la rete e trasmettere i certificati.|UNI EN 1263-1
Sotto la rete c'è lo spazio libero richiesto?|C|4|Liberare lo spazio o vietare il lavoro sopra.|UNI EN 1263-2
La rete è fissata lungo tutto il bordo?|C|4|Completare i fissaggi prima dell'uso.|UNI EN 1263-2
La rete è libera da detriti e senza strappi?|C|3|Pulire o sostituire la rete.|manuale
I montatori sono formati e usano una PLE o l'aggancio?|C|4|Fermare la posa.|artt. 115 e 73
#kpl|Ponteggi e quota|Piattaforma elevabile (PLE)|\bple\b|piattaforma (elevabile|aerea|di lavoro)|cestello
L'operatore ha l'abilitazione per questo tipo di PLE?|D|3|Fermare la PLE e trasmettere l'abilitazione.|art. 73
La verifica periodica è valida?|D|3|Vietare l'uso e trasmettere il verbale.|art. 71, All. VII
Chi è nel cestello è agganciato, se il tipo di PLE lo richiede?|C|4|Fermare la PLE fino all'aggancio.|manuale, art. 115
Il terreno regge e gli stabilizzatori sono estesi?|C|4|Fermare la PLE e ripristinare l'appoggio.|manuale
Le linee elettriche sono a distanza di sicurezza?|C|4|Fermare la manovra.|artt. 83 e 117
Nessuno esce dal cestello in quota se non previsto?|C|4|Vietare lo sbarco in quota.|manuale
L'area sotto è delimitata e c'è chi può manovrare da terra?|C|3|Delimitare e nominare l'addetto a terra.|PSC, manuale
#kau|Ponteggi e quota|Ponti autosollevanti e sospesi|autosolleva|ponte sospeso|ponti sospesi|navicell
La verifica periodica è valida?|D|3|Vietare l'uso e trasmettere il verbale.|art. 71, All. VII
Gli ancoraggi della colonna rispettano il manuale?|C|4|Interdire l'uso e ripristinare gli ancoraggi.|manuale
Peso e numero di persone sono sotto il limite?|C|4|Ridurre subito il carico.|manuale
Gli utilizzatori sono addestrati alla discesa di emergenza?|D|3|Addestrare gli utilizzatori prima dell'uso.|art. 73
L'area sotto è chiusa?|C|3|Delimitare l'area.|PSC
#kgc|Strutture|Getto con autopompa|\bgetto|\bgetti\b|autopomp|pompaggio|autobetonier
L'autopompa è su terreno verificato e con stabilizzatori estesi?|C|4|Fermare il getto e ripristinare l'appoggio.|manuale
Il braccio resta lontano dalle linee elettriche?|C|4|Fermare la manovra.|artt. 83 e 117
Il terminale del tubo è trattenuto e senza curve strette?|C|4|Fermare la pompa e correggere il tubo.|manuale
Le informazioni tra impresa e fornitore del calcestruzzo sono state scambiate?|D|2|Completare lo scambio di informazioni.|art. 26, procedura per la fornitura di calcestruzzo
Il getto procede senza accumuli sul solaio?|C|4|Fermare il getto e distribuire il carico.|art. 142, POS
Chi getta ha parapetti o ponte di getto?|C|4|Installare la protezione prima di proseguire.|artt. 115 e 126
#kdi|Strutture|Disarmo dei casseri|disarm|scasser
Il Direttore dei Lavori ha autorizzato il disarmo?|D|3|Fermare il disarmo fino all'autorizzazione.|art. 145
Il disarmo procede in modo graduale, come da sequenza?|C|4|Fermare e ripristinare la sequenza.|art. 145, POS
Sotto e intorno la zona è interdetta?|C|4|Interdire la zona.|art. 145
I puntelli di seconda fase restano dove previsti?|C|4|Ripristinare i puntelli.|progetto
Tavole e chiodi sono tolti subito dal passaggio?|C|2|Pulire e raccogliere il legname.|art. 108
I bordi che restano scoperti sono protetti?|C|4|Installare i parapetti.|artt. 126 e 146
#kdm|Demolizioni e bonifiche|Demolizione meccanica con escavatore|demoli.*(meccan|escavat|pinza|mezz)|(meccan|escavat|pinza)[a-z ]*demoli|pinza
Il programma di demolizione è nel POS e viene seguito?|D|3|Fermare la demolizione fino al documento.|art. 151
Il mezzo resta a distanza dalla parte che può cadere?|C|4|Arretrare il mezzo.|artt. 151 e 155
La cabina ha la protezione contro la caduta di oggetti?|C|3|Sostituire o adeguare il mezzo.|art. 71, All. V
Nessuno è a piedi nel raggio d'azione?|C|4|Fermare il mezzo e allontanare le persone.|art. 71, All. VI
Le polveri sono abbattute con acqua?|C|2|Attivare l'abbattimento.|art. 153
Il mezzo non lavora su solai non verificati?|C|4|Fermare il mezzo fino alla verifica.|artt. 150 e 151
#kda|Demolizioni e bonifiche|Demolizione a mano|demoli.*(manual|a mano)|(manual)[a-z ]*demoli|piccon|martellett
Si procede dall'alto verso il basso?|C|4|Fermare e ripristinare la sequenza.|art. 151
Nessuno lavora in piedi sul muro da demolire?|C|4|Far scendere gli addetti e installare un ponte.|art. 152
Il ponte di lavoro è indipendente dalla parte da demolire?|C|4|Fermare e installare un ponte indipendente.|art. 152
Le macerie scendono da un canale chiuso?|C|3|Installare il canale di scarico.|art. 153
Vibrazioni e rumore dei martelli sono gestiti con turni e DPI?|D|2|Definire turni e fornire i DPI.|artt. 192 e 203
Lo sbarramento alla base è presente?|C|3|Chiudere la zona sottostante.|art. 154
#ksb|Terra e fondazioni|Scavo di sbancamento|sbancament|scavo generale|scarpat
La pendenza della scarpata è quella della relazione geotecnica?|C|4|Allontanare le persone e riprofilare.|artt. 118 e 119
Il ciglio è protetto e senza depositi o mezzi vicini?|C|4|Arretrare i carichi e proteggere il ciglio.|artt. 118 e 120
La rampa dei mezzi ha franco per i pedoni?|C|3|Allargare la rampa o separare i pedoni.|All. XVIII
Il piede dello scavo resta libero da persone mentre scava il mezzo?|C|4|Allontanare le persone.|art. 118
Edifici e strade vicini sono controllati?|D|3|Attivare il controllo e trasmettere le letture.|PSC, progetto
Dopo la pioggia il fronte è stato ricontrollato?|D|3|Interdire lo scavo fino al controllo.|art. 119
#ktn|Terra e fondazioni|Scavo in trincea o a sezione ristretta|trince|sezione (obbligat|ristrett)|blindaggi|sbadacch|scav[oi] (in |a )?pozz
Oltre 1,50 m la trincea è armata se il terreno non regge?|C|4|Far uscire gli addetti e armare lo scavo.|art. 119
Le armature sporgono almeno 30 cm dal bordo?|C|3|Rialzare le armature.|art. 119
C'è una scala per uscire vicino a chi lavora?|C|4|Installare la scala.|artt. 108 e 113
Il materiale scavato è lontano dal ciglio?|C|4|Arretrare il materiale.|art. 120
Si entra solo dopo la posa delle protezioni?|C|4|Far uscire gli addetti.|artt. 118 e 119
A fine turno la trincea è recintata o coperta?|C|3|Recintare o coprire.|art. 118, PSC
#kae|Demolizioni e bonifiche|Rimozione lastre in cemento-amianto|eternit|cemento.?amianto|lastre[a-z ]*amianto
Il piano di lavoro è stato inviato all'ASL nei termini?|D|3|Non iniziare la rimozione.|art. 256
Le lastre sono incapsulate prima di toccarle?|C|4|Fermare e applicare l'incapsulante.|art. 251, D.M. 6/9/1994
La copertura è protetta contro lo sfondamento?|C|4|Fermare il lavoro e installare reti o passerelle.|art. 148
Le lastre sono smontate intere, senza rotture?|C|3|Vietare rotture e attrezzi ad alta velocità.|D.M. 6/9/1994
Tute, maschere e unità di decontaminazione sono in uso?|C|4|Fermare il lavoro fino al ripristino.|artt. 251 e 252
I pacchi sono sigillati, etichettati e separati?|C|3|Sigillare ed etichettare i pacchi.|artt. 251 e 256
#kpt|Area e logistica|Postazioni fisse di lavoro e tettoie|tettoia a protez|postazion[ei] (di lavoro|fiss)|piegaferr|confezione (di )?malt
La postazione sotto carichi o ponteggi ha un tetto robusto?|C|4|Spostare la postazione o installare la tettoia.|art. 114
La tettoia è stabile e non è usata come deposito?|C|3|Stabilizzare la tettoia e togliere il materiale.|art. 114, PSC
Le macchine hanno ripari, arresto di emergenza e differenziale?|C|3|Fermare la macchina fino al ripristino.|artt. 71 e 80
La postazione è fuori dal passaggio di mezzi e carichi sospesi?|C|3|Spostare la postazione.|artt. 108 e 114
Pavimento, luce ed estintore sono adeguati?|C|2|Ripristinare pavimento, luce ed estintore.|artt. 46 e 108
#kfr|Demolizioni e bonifiche|Frantoio mobile e recupero macerie|frantum|frantoi|vagliatur|vaglio
Dichiarazione CE, manuale e autorizzazione ambientale sono in cantiere?|D|3|Fermare l'impianto e trasmettere i documenti.|art. 71, D.Lgs. 152/2006
Nastri e bocca di carico hanno ripari e arresto di emergenza?|C|4|Fermare l'impianto fino al ripristino.|art. 71, All. V
Gli inceppamenti si liberano solo a macchina ferma e bloccata?|C|4|Fermare l'impianto e applicare la procedura.|art. 71, All. VI
Nessuno sta a piedi tra escavatore, frantoio e cumuli?|C|4|Allontanare le persone e delimitare l'area.|artt. 71 e 108
Acqua nebulizzata e filtri limitano polvere e silice?|C|3|Attivare la nebulizzazione e fornire i filtri.|artt. 236 e 237
Il rumore è valutato e l'otoprotezione è usata?|C|2|Fornire gli otoprotettori e limitare l'accesso.|artt. 190 e 193
Le macerie sono state controllate prima della frantumazione (amianto, gesso, impianti)?|D|3|Fermare la frantumazione fino al controllo.|art. 248, D.Lgs. 152/2006
#kdf|Demolizioni e bonifiche|Demolizione di fondazioni e strutture interrate|demoli[a-z ]*(delle |di )?(fondaz|interrat|platea|plint)|(fondaz|interrat)[a-z ]*demoli
Sottoservizi, cisterne e vuoti sotto la fondazione sono stati cercati?|D|3|Fermare lo scavo fino alla verifica.|PSC
Le fondazioni dei fabbricati vicini restano sostenute?|C|4|Interdire la zona fino alla verifica strutturale.|artt. 119 e 150
Il fronte resta stabile mentre si estrae la fondazione?|C|4|Allontanare le persone e riprofilare.|art. 119
Il martello demolitore lavora con persone fuori dal raggio di proiezione?|C|4|Allontanare le persone.|art. 118
La zona è compresa nella valutazione del rischio bellico?|D|3|Sospendere fino alla valutazione.|artt. 28, 91 e 100
I vuoti lasciati sono recintati o riempiti subito?|C|3|Recintare o riempire.|art. 118
#kse|Demolizioni e bonifiche|Smontaggio di tettoie e strutture metalliche|(smontagg|rimozion|demoli)[a-z ]*(tettoi|acciaio|struttur[ae] metall|carpenteria metall|ferro|pensilin|capannon)
La sequenza di smontaggio è scritta e approvata?|D|3|Fermare lo smontaggio fino al documento.|art. 151, POS
Ogni elemento è agganciato prima di togliere bulloni o tagliare?|C|4|Fermare il lavoro e sostenere l'elemento.|POS, All. VI
La parte che resta è controventata a ogni fase?|C|4|Interdire l'area e controventare.|artt. 150 e 151
Il manto di copertura è stato controllato per amianto e sfondamento?|D|3|Vietare l'accesso in copertura fino alla verifica.|artt. 148 e 248
Il taglio a caldo ha permesso ed estintore, e la vernice è stata controllata per il piombo?|C|3|Fermare il taglio e completare i controlli.|artt. 46 e 223
Chi lavora in quota usa PLE o è agganciato?|C|4|Fermare l'addetto non protetto.|art. 115
#klv|Coperture|Linee vita e ancoraggi|line[ae] vita|ancoraggi? (in copertura|permanent)|dispositiv[io] di ancoraggio
Chi monta la linea vita ha un ancoraggio provvisorio o un parapetto?|C|4|Fermare il montaggio fino alla protezione.|art. 115
Il supporto e i fissaggi sono quelli della relazione di calcolo?|D|3|Vietare l'uso fino alla verifica del progettista.|relazione di calcolo
Prima dell'uso ci sono certificati, dichiarazione di posa e collaudo?|D|3|Vietare l'uso e trasmettere i documenti.|art. 115, norme UNI
Il cartello con numero massimo di persone è esposto all'accesso?|C|2|Installare il cartello.|manuale
Lo spazio libero sotto basta ad arrestare la caduta?|C|4|Vietare l'uso o cambiare sistema.|art. 115, manuale
L'ultimo controllo periodico è valido?|D|3|Vietare l'uso fino al controllo.|manuale
#kfa|Finiture|Facciate continue e vetrate|facciat[ae] (continu|vetrat|ventilat)|curtain|sistemi di facciata|cellul[ae] di facciata
Esiste un piano di sollevamento per pannelli e lastre?|D|3|Sospendere i sollevamenti e trasmettere il piano.|All. VI
Il pannello resta agganciato fino al fissaggio definitivo?|C|4|Vietare lo sgancio anticipato.|POS, All. VI
Con vento oltre il limite la posa si ferma?|C|4|Sospendere la posa.|All. VI
I piani aperti hanno parapetto finché la facciata non è chiusa?|C|4|Ripristinare i parapetti.|artt. 126 e 146
L'area sotto la posa è interdetta per tutta l'altezza?|C|4|Interdire l'area.|PSC
Ventose e telai di presa hanno il controllo valido?|D|3|Mettere fuori servizio quelli senza controllo.|art. 71, All. VI
#kpo|Finiture|Porte interne, portoni e porte tagliafuoco|\bport[ei]\b|\bporton[ei]\b|serramenti intern|tagliafuoco
Porte e portoni in attesa sono legati e non solo appoggiati?|C|3|Vincolare o stendere le porte.|art. 168, POS
Ante e telai pesanti sono mossi con carrello e in più persone?|C|2|Fornire ausili e addetti.|art. 168
Le porte dei vani ascensore e dei vuoti sono protette fino alla posa?|C|4|Ripristinare la protezione del vano.|art. 146
Molle e motori dei portoni sono bloccati durante il montaggio?|C|4|Bloccare molle e alimentazione.|art. 71
La posa non chiude vie di fuga ancora in uso?|C|3|Garantire una via di fuga alternativa.|artt. 43 e 46
Schiume e sigillanti sono usati con aerazione e lontano da fiamme?|C|2|Aerare e allontanare gli inneschi.|artt. 46 e 225
#kpg|Finiture|Pavimento sopraelevato o galleggiante|gall?egg?iant|sopraelevat
I vuoti del pavimento aperto sono coperti o delimitati?|C|3|Coprire o delimitare i vuoti.|artt. 108 e 146
Il passaggio delle altre imprese ha un percorso stabile?|C|3|Creare un percorso stabile e segnalato.|artt. 92 e 108
Nessuno lavora sui cavi in tensione sotto il pavimento?|C|4|Fermare il lavoro e sezionare.|artt. 82 e 83
Il taglio dei pannelli è con aspirazione?|C|2|Collegare l'aspirazione.|artt. 225 e 237
I carichi su pannelli e carrelli rispettano la portata?|C|3|Ridurre o ripartire i carichi.|scheda del produttore
In copertura il bordo è protetto anche con il pavimento rialzato?|C|4|Rialzare il parapetto.|art. 126
#kmq|Finiture|Massetti e sottofondi|massett|sottofond|caldan
La pompa del massetto ha tubi fissati e scarico della pressione prima di aprire?|C|3|Fermare la pompa e ripristinare i fissaggi.|art. 71, manuale d'uso
La mescolatrice ha griglia e arresto funzionanti?|C|4|Fermare la macchina fino al ripristino.|art. 71, All. V
Sacchi e sabbia sono ripartiti senza sovraccaricare il solaio?|C|3|Ripartire i carichi.|progetto
La polvere di cemento e silice è limitata e i filtri sono usati?|C|3|Ridurre la polvere e fornire i filtri.|artt. 225 e 237
Aperture e bordi al piano sono protetti?|C|4|Proteggere le aperture.|artt. 126 e 146
La zona fresca è chiusa e resta un'altra uscita?|C|2|Chiudere la zona e indicare il percorso.|art. 108
#ge|Controlli trasversali|Controlli generali|controllo generale
La lavorazione è descritta nel POS dell'impresa?|D|3|Sospendere la lavorazione fino ad aggiornamento e verifica del POS.|artt. 92 e 101, All. XV
Si lavora come previsto dal PSC?|C|3|Riallineare la lavorazione al PSC.|artt. 92 e 100
Gli addetti sono formati e idonei per questo lavoro?|D|3|Fermare chi non è formato o idoneo.|artt. 37 e 41
Il preposto è presente e controlla?|C|3|Garantire la presenza del preposto.|art. 19
Attrezzature e macchine sono conformi e integre?|C|3|Mettere fuori servizio quelle non idonee.|artt. 70 e 71
Il rischio di caduta dall'alto è protetto?|C|4|Fermare il lavoro fino alla protezione.|artt. 111 e 115
I DPI previsti sono indossati?|C|2|Far indossare i DPI previsti.|artt. 77 e 78
Non ci sono interferenze pericolose con altri lavori?|C|3|Sfalsare tempi o zone di lavoro.|art. 92
Ordine, passaggi e vie di fuga sono a posto?|C|2|Liberare passaggi e vie di fuga.|artt. 95 e 108`.split("\n")) {
  const p = r.split("|");
  if (r[0] == "#") L.push({ id: p[0].slice(1), c: p[1], n: p[2], k: new RegExp(p.slice(3).join("|")), q: [] });
  else L.at(-1).q.push([p[0], p[1], +p[2], p[3], p[4]]);
}
const CC = [
  "Area e logistica",
  "Demolizioni e bonifiche",
  "Terra e fondazioni",
  "Strutture",
  "Ponteggi e quota",
  "Coperture",
  "Finiture",
  "Restauro",
  "Impianti",
  "Mezzi e attrezzature",
  "Infrastrutture",
  "Controlli trasversali",
];
const FAM = [
  [/ponteg/, "Ponteggio", "pm pu ptr psm pve pmt kcc ktb kca kau kcp"],
  [/ponti?\b|impalcat|trabatt|cavallett|\bple\b|cestell|quota|anticadut/, "Lavori in quota", "ktb kpl kca pm pu kau kpp krt klv qu fu kcp"],
  [/\bgru\b|autogr|solleva/, "Gru e sollevamenti", "gt kgm kbg so mt kcc"],
  [/scav|sbanc|trince/, "Scavi", "sc ksb ktn mm be bb ksi tr re co"],
  [
    /demoli|strip|rimozion|smontagg(?![a-z ]*(ponteg|gru|trabat))|frant|macerie/,
    "Demolizioni e smontaggi",
    "de kdm kda kdf kst kse kfr tc am bb de2",
  ],
  [/amiant|eternit/, "Amianto", "am kae in de2"],
  [/casser|\bgett|calcestr|disarm|c\. ?a\b|cement/, "Calcestruzzo", "ca ar kgc kdi sl pr tc"],
  [/ferr[io]\b|armatur/, "Armature e ferro", "ar cm krm ksc kpa"],
  [/fondaz|platea|plint/, "Fondazioni", "kfo pa sf ca ar kgc kbg ksb"],
  [/solai/, "Solai", "sl kmx krs kgc kdi kpp krt pr"],
  [/copert|\btett/, "Coperture", "co2 gu fv klv kft kcp kpp krt le kae"],
  [/facciat/, "Facciate", "kfa sr cp kos it krp pm pu kau kpl"],
  [/mur[oai]|muratur/, "Murature e muri", "mu kfm kms cs kas krp kca pm"],
  [/restaur/, "Restauro", "kra krp krm krl kop kas"],
  [/elettr|cavi\b|quadr/, "Impianti elettrici", "el ie kqu kcb lt kcv kte ksp kma kft"],
  [/idraul|idric|termic|tubaz|meccanic/, "Impianti meccanici", "ii kid ae kvr kce ga kai pc kgs"],
  [/impiant/, "Impianti", "ie el kqu ii kid ae kvr kai ksp kce kte kft as ga pc"],
  [/antincend/, "Antincendio", "kai ksp em pc"],
  [/paviment|massett/, "Pavimenti", "pv kmq kpg kcm ch"],
  [/intonac|tintegg|vernic/, "Intonaci e tinte", "it ti krp kra pm pu ktb kca"],
  [/serrament|vetr|infiss|\bport[ei]\b|porton/, "Serramenti, porte e vetri", "sr kpo kfa kpm kos kpl pu"],
  [/strad|asfalt|marciap/, "Strada", "st ksd af kcm kso kpi"],
  [/sicurezza/, "Sicurezza: quale sistema?", "klv ksp kai"],
  [/attrezzatur|apparecchiatur|macchin/, "Macchine e attrezzature", "bt ta ce mt kma ae kce kar kpt"],
  [/estern|parchegg/, "Opere esterne", "kcm ksd kso kre kpi kvp tr kpz"],
  [/recuper/, "Recupero", "krs kra krp krm krl kst cs"],
  [/bonific/, "Bonifiche", "bb am kae in krv"],
  [/acciaio|carpent|saldat/, "Acciaio", "cm sa ksc kpa kpl krt"],
  [/ascens|montacar/, "Ascensori", "as ksm mt"],
  [/scal[ae]\b|ramp/, "Scale e rampe", "ksc ksm kpa krm"],
  [/alber|verde|\bpiant/, "Verde", "ve kvp"],
];
const STOP =
  /^(della|delle|dello|degli|dalla|dalle|alla|alle|nella|nelle|sulla|sulle|edificio|edifici|fabbricato|piano|posa|area|zona|cantiere|opere|lavori|lavoro|montaggio|smontaggio|realizzazione|esecuzione|completamento|attivit.*|primo|secondo|terzo|interno|interna|esterno|esterna|interni|esterni|strutture|struttura|controllo|controlli|materiale|materiali|per|con|sopra|sotto|nuovo|nuova|inizio)$/;
const rad = (l) => (l.n + " " + l.k.source).toLowerCase().replace(/\\[bs]|\(\?<?[!=]/g, " ");
function gruppi(A) {
  const t = A.t.toLowerCase(),
    out = [],
    vis = new Set();
  for (const [k, n, i] of FAM)
    if (k.test(t)) {
      const x = i
        .split(" ")
        .map((i) => L.find((l) => l.id == i))
        .filter((l) => !vis.has(l.id));
      x.forEach((l) => vis.add(l.id));
      if (x.length) out.push([n, x]);
    }
  const p = [...new Set(t.match(/[a-zàèéìòù]{4,}/g) || [])]
    .filter((w) => !STOP.test(w) && !FAM.some((f) => f[0].test(w)))
    .map((w) => (w.length > 5 ? w.slice(0, -1) : w));
  const x = L.filter((l) => l.id != "ge" && !vis.has(l.id) && p.some((w) => new RegExp("(^|[^a-zà-ù])" + w).test(rad(l))));
  if (x.length) out.push([out.length ? "Altre lavorazioni collegate" : "Lavorazioni collegate", x.slice(0, 12)]);
  return out;
}

// Coppie di lavorazioni che interferiscono nella stessa zona e negli stessi giorni
const REG = [
  [
    /amiant|eternit|bellic|ordign/,
    null,
    "Una delle due richiede l'area vietata agli altri.",
    "Nessun altro lavoro nella zona fino alla restituzione dell'area.",
  ],
  [
    /saldat|guain|cannello|brasat|taglio a caldo|ossitaglio/,
    /vernic|pittur|solvent|resin|coll[ae]\b|isol|cappotto|legno|schium|gas\b|bitum/,
    "Lavoro a caldo vicino a materiali infiammabili.",
    "Giorni diversi, oppure zona separata con permesso di lavoro a caldo ed estintore.",
  ],
  [
    /demoli|strip|rimozion/,
    null,
    "Caduta di materiali, polvere e rumore verso l'altra squadra.",
    "Zona sbarrata durante la demolizione; l'altra attività parte a zona liberata.",
  ],
  [
    /\bgru\b|autogr|solleva|prefabbric|carpenteria metall|acciaio|facciat|\buta\b/,
    null,
    "Carichi sospesi sopra o vicino all'altra squadra.",
    "Fascia oraria riservata ai sollevamenti, area interdetta e un segnalatore.",
  ],
  [
    /ponteg|copert|\btett|lattoner|lucernar|parapett|quota/,
    null,
    "Caduta di materiali dall'alto verso chi lavora sotto.",
    "Nessuno sotto durante il lavoro in alto, oppure mantovana e zona interdetta.",
  ],
  [
    /scav|sbanc|trince/,
    /ponteg|gru|autogr|autopomp|gett|mezzi|camion|deposit|fondaz/,
    "Carichi e vibrazioni vicino al ciglio dello scavo.",
    "Distanza dal ciglio segnata a terra e scavo protetto prima dell'altra attività.",
  ],
  [
    /scav|sbanc|escavat|rull|asfalt|movimento terra/,
    null,
    "Mezzi in movimento vicino alle persone.",
    "Percorsi separati per mezzi e pedoni, moviere nelle manovre.",
  ],
  [
    /elettr|quadr|cabin|collaud|prov[ae]\b|messa in servizio/,
    null,
    "Messa in tensione o prove con altri presenti.",
    "Un solo responsabile dà tensione e avvisa tutti; area interdetta durante le prove.",
  ],
  [
    /gett|autopomp|calcestr|casser|disarm/,
    null,
    "Lavoro sopra e sotto il solaio, tubo e braccio della pompa in movimento.",
    "Piano sotto libero durante getto e disarmo; area della pompa interdetta.",
  ],
  [
    /vernic|pittur|solvent|resin|sabbiat|schium/,
    null,
    "Vapori o polveri verso l'altra squadra.",
    "Aerazione e zona separata, oppure orari diversi.",
  ],
];

export { L, CC, gruppi, REG };
