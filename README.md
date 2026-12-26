<div align="center">

# MARVEList

**Il tuo universo. La tua timeline.**

Il diario personale dell'Universo Marvel: ordine di visione, progressi, voti, maratone pianificate in automatico, notizie e un assistente IA in stile J.A.R.V.I.S.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1-6DB33F?logo=springboot&logoColor=white)
![Java](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

**[Prova MARVEList online](https://marvelist-eta.vercel.app)**

![Home di MARVEList](docs/screenshots/home.png)

</div>

---

## Indice

- [Perché ho creato MARVEList](#perché-ho-creato-marvelist)
- [Panoramica delle funzionalità](#panoramica-delle-funzionalità)
- [Come funziona l'app, pagina per pagina](#come-funziona-lapp-pagina-per-pagina)
- [J.A.I.R.V.I.S., l'assistente IA](#jairvis-lassistente-ia)
- [Architettura](#architettura)
- [Tecnologie e motivazioni](#tecnologie-e-motivazioni)
- [La logica più interessante](#la-logica-più-interessante)
- [Sicurezza](#sicurezza)
- [Struttura del progetto](#struttura-del-progetto)
- [Avviare il progetto in locale](#avviare-il-progetto-in-locale)
- [Deploy online](#deploy-online)
- [Test](#test)
- [Cosa ho imparato e sviluppi futuri](#cosa-ho-imparato-e-sviluppi-futuri)

---

## Perché ho creato MARVEList

Sono un grande fan Marvel e, come tanti, mi sono perso più volte tra film, serie Disney+, vecchi film Fox, serie Netflix e animazione. Le app di tracking generiche trattano ogni titolo come un elemento a sé, ma nel mondo Marvel **l'ordine conta**: una serie spiega un film, un One-Shot va visto subito dopo un certo titolo, e prima di un grande evento bisogna sapere cosa recuperare.

Per il mio progetto Capstone ho quindi deciso di costruire l'app che avrei voluto usare io: un posto unico dove seguire l'ordine di visione, segnare cosa ho visto, organizzarmi le maratone e chiedere consigli a un assistente che "parla Marvel".

---

## Panoramica delle funzionalità

| Area | Cosa si può fare |
| --- | --- |
| **Timeline** | Tre livelli di visione (MCU, Marvel Fan, Marvel GOD), titoli divisi per fase in accordion, ricerca, presa visione di un'intera fase |
| **Schede titolo** | Trama, cast e trailer da TMDB, minuti visti per i film, episodi per le serie, voto da 0,5 a 10 scudi, preferiti, "Guarda dopo" |
| **Schede episodio** | Ogni episodio di una stagione ha la sua scheda: immagine e sinossi da TMDB, visto, voto a scudi e passaggio al precedente o al successivo |
| **Community** | In fondo a ogni scheda (film, stagione, episodio) i commenti dei fan, con GIF di KLIPY ed etichetta *Spoiler*. I commenti degli altri restano dietro un avviso spoiler finché non confermo di aver visto il titolo |
| **Profilo** | Statistiche (film, serie, ore di visione, voto medio), grado da *Recluta S.H.I.E.L.D.* a *GOD OF MARVEL*, nickname e avatar, "Continua a guardare", preferiti |
| **Maratone** | Scelgo titoli, date e ritmo (film a settimana, episodi al giorno) e l'app genera il calendario giorno per giorno |
| **Road To** | Percorsi pronti per prepararsi ai grandi eventi: *Secret Wars*, *Endgame*, *Spiderverse*, *Defenders* |
| **News** | Le notizie Marvel degli ultimi 14 giorni in stile *Daily Bugle*, con collegamento alle schede del catalogo |
| **J.A.I.R.V.I.S.** | Chat con un'IA esperta di MCU, fumetti e serie, che conosce anche il funzionamento dell'app |
| **FAQ** | 25 domande e risposte con ricerca e filtri, presentate dall'Osservatore |
| **Account** | Registrazione con conferma via email, login con JWT |

---

## Come funziona l'app, pagina per pagina

### Home, registrazione e accesso

La landing page presenta l'app e porta alla Timeline. Le pagine sono responsive: su mobile lo sfondo con il logo MARVEL si adatta alla larghezza dello schermo invece di essere tagliato.

<p align="center">
  <img src="docs/screenshots/home-mobile.png" alt="Home su mobile" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/login.png" alt="Pagina di login" width="560">
</p>

Per registrarmi inserisco nome, cognome, email e una password robusta. L'account resta **disattivato** finché non clicco il link che ricevo per email (template HTML con i colori Marvel). Il link scade dopo 24 ore. Dopo il login il backend restituisce un **token JWT**, che il frontend salva e allega a ogni richiesta.

### Timeline: il cuore dell'app

![Timeline con lo slider dei livelli di visione](docs/screenshots/timeline.png)

In cima c'è uno slider con tre livelli di visione, ognuno con il suo tema di colore e un personaggio animato a 8 bit disegnato in puro CSS:

- **MCU**: solo i film e le serie principali (la "Sacra Linea Temporale"). Iron Man che galleggia.
- **Marvel Fan**: aggiunge i progetti del Multiverso canonizzati (Spider-Man di Tobey Maguire e Andrew Garfield, Daredevil Netflix…). Wolverine sfodera gli artigli.
- **Marvel GOD**: tutto ciò che ha il logo Marvel, compresi i film Fox, le serie ABC e l'animazione. Capitan America afferra lo scudo e lo lancia.

I titoli sono divisi per fase in **accordion**. Ogni fase mostra il conteggio dei visti, una barra di avanzamento e un anello che, cliccato, segna come vista (o azzera) l'intera fase.

![Accordion delle fasi](docs/screenshots/timeline-phase.png)

Ogni card ha un cuore per i preferiti, un cerchio per il "visto" e una sottile barra con la percentuale vista. I titoli non ancora usciti mostrano la fascia **IN ARRIVO** con la data di uscita e non contano nei progressi.

Alla prima apertura della sessione parte un'intro animata con le Gemme dell'Infinito:

<p align="center"><img src="docs/screenshots/intro-infinity.png" alt="Intro delle Gemme dell'Infinito" width="720"></p>

### Scheda del titolo

![Scheda di Iron Man](docs/screenshots/media-detail.png)

Da ogni card si apre la scheda, con dati presi in tempo reale da **TMDB**: trama, durata, voto TMDB, cast principale e trailer YouTube. Qui posso:

- per i **film**, segnare i minuti visti con lo slider e salvarli: il film finisce in "Continua a guardare" e, a durata completa, diventa visto da solo;
- per le **serie**, toccare i singoli episodi o il pulsante **ALL**;
- dare un **voto a scudi** di Capitan America da 0,5 a 10 (metà scudo = mezzo voto), sempre su una fila; da touch si vota facendo scorrere il dito e si toglie il voto toccando di nuovo il suo scudo;
- aggiungerlo ai **preferiti**;
- metterlo in **"Guarda dopo"**.

**"Guarda dopo"** serve quando voglio rimandare un titolo senza bloccare i miei progressi. La locandina prende un bordo giallo e il titolo:

- nella barra della fase conta come "fatto", con un tratto giallo: se manca solo lui la fase risulta completa;
- nelle maratone esce dal calendario e dal totale;
- **non** conta per il grado del profilo: per diventare *Eroe* devo aver visto davvero tutto l'MCU.

<p align="center">
  <img src="docs/screenshots/timeline-mobile.png" alt="Timeline su mobile" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/media-detail-mobile.png" alt="Scheda su mobile" width="260">
</p>

### Profilo e gradi

![Profilo con statistiche e grado](docs/screenshots/profile.png)

Il profilo riassume tutto: film visti per intero, serie e stagioni complete, **ore di visione** (contano anche i titoli lasciati a metà) e voto medio. Posso cambiare nickname e scegliere uno degli emblemi Marvel come avatar.

Il **badge del grado** cresce con quello che ho completato, seguendo i tre livelli della Timeline:

| Livello | Gradi |
| --- | --- |
| MCU (rossi) | Recluta S.H.I.E.L.D. → Soldato → Generale S.H.I.E.L.D. → **Eroe** (100% MCU) |
| Marvel Fan (gialli) | Avenger → Avenger OG → **Planet Avenger** (100% Marvel Fan) |
| Marvel GOD (celesti) | Solar → Universe → Galaxy → Multiverse Avenger → **GOD OF MARVEL** |

Sotto il badge c'è sempre l'indicazione del prossimo grado e di quanti titoli mancano. Più in basso trovo le mie maratone, **"Continua a guardare"** (la watchlist automatica dei titoli iniziati ma non finiti) e i preferiti.

![Continua a guardare e preferiti](docs/screenshots/profile-lists.png)

### Maratone

<p align="center">
  <img src="docs/screenshots/marathon-form.png" alt="Creazione di una maratona" width="49%">
  <img src="docs/screenshots/marathon.png" alt="Calendario della maratona" width="49%">
</p>

Una maratona si crea in pochi passi:

1. scelgo nome, sfondo (un'immagine caricata o la locandina di un titolo) e il livello di partenza;
2. tolgo i titoli che non mi interessano, eventualmente nascondendo quelli già visti;
3. imposto date di inizio e fine, **film a settimana**, **episodi al giorno** e se mescolare film e serie nello stesso giorno.

Mentre compilo il form, il backend calcola un'**anteprima del piano**. Se non c'è il tempo materiale, mi avvisa prima di salvare e mi propone la data di fine minima. Una volta creata, la maratona diventa un calendario "Oggi / Domani / …": spunto quello che guardo e risulta visto anche nel profilo. Se salto un giorno, quello che non ho visto scivola automaticamente sui giorni successivi.

### Road To

![Road To](docs/screenshots/road-to.png)

Quattro percorsi pronti, ognuno guidato da un personaggio con le sue animazioni e il suo colore:

- **Road to Secret Wars** (Doctor Doom, prima Road to Doomsday): tutto quello che serve prima di *Avengers: Secret Wars*, con il conto alla rovescia fino al 17 dicembre 2027. Un selettore permette di passare da **Tutto** agli **Essenziali**, i 24 titoli indispensabili (da *X-Men* ad *Avengers: Doomsday*, con tutti i film di Spider-Man dal 2002). In **Tutto** ci sono anche tutti i film degli X-Men e di Wolverine, Venom, lo Spider-Verse animato, *Blade*, *Ghost Rider*, le serie di Daredevil, Jessica Jones e The Punisher, *Hawkeye*, *Echo*, *Ironheart*, *Agatha All Along* e *VisionQuest*;
- **Road to Endgame** (Thanos): la saga dell'Infinito;
- **Road to Spiderverse** (Spider-Man): tutte le versioni dell'Uomo Ragno, in tre livelli. **MCU** (il punto di partenza: la trilogia di Raimi, i due *The Amazing Spider-Man* e lo Spider-Man dell'MCU fino a *Brand New Day*), **New MCU** (in più l'universo Sony, lo Spider-Verse animato, le serie e i titoli in arrivo) e **Tutto**;
- **Road to Defenders** (Daredevil): le serie Netflix di Daredevil, Jessica Jones, Luke Cage, Iron Fist, The Defenders e The Punisher, *Daredevil: Born Again*, *She-Hulk*, *Hawkeye*, *Echo*, *No Way Home* e *Brand New Day*. Gli **Essenziali** tengono solo le serie dei Defenders e *Born Again*, senza le stagioni che si possono saltare.

Selezionando una card compaiono gli accordion del percorso, con le stesse funzioni della Timeline.

![Lista della Road to Secret Wars](docs/screenshots/road-to-list.png)

### News: il Daily Bugle

<p align="center">
  <img src="docs/screenshots/intro-bugle.png" alt="Intro del Daily Bugle" width="49%">
  <img src="docs/screenshots/news.png" alt="Pagina News" width="49%">
</p>

Le notizie arrivano dal feed RSS di **Google News** in italiano (articoli Marvel degli ultimi 14 giorni) e sono impaginate come la prima pagina del *Daily Bugle*. Ci sono un articolo in apertura, le ultime notizie, le prossime uscite e una ricerca. Se un articolo parla di un titolo del catalogo, accanto compare il link alla sua scheda: il riconoscimento usa il nome più lungo trovato nel testo, così "Avengers: Doomsday" vince su "Avengers".

### FAQ

<p align="center">
  <img src="docs/screenshots/intro-watcher.png" alt="Intro dell'Osservatore" width="49%">
  <img src="docs/screenshots/faq.png" alt="Pagina FAQ" width="49%">
</p>

L'Osservatore dalla Luna blu risponde alle domande frequenti, divise per sezione, con ricerca e filtri. Le stesse FAQ sono anche la "base di conoscenza" di J.A.I.R.V.I.S.

---

## J.A.I.R.V.I.S., l'assistente IA

![Chat con J.A.I.R.V.I.S.](docs/screenshots/jairvis.png)

**J.A.I.R.V.I.S.** (gioco di parole tra *J.A.R.V.I.S.* e *AI*) è l'assistente personale dell'app, ispirato all'IA di Tony Stark. Lo raggiungo dal menu o dal pulsante flottante **AI**, che si nasconde mentre scorro per non coprire le card.

### Caratteristiche

- **Esperto Marvel**: risponde su MCU, fumetti, serie TV, scene post-credit e consigli su cosa guardare.
- **Conosce MARVEList**: a ogni domanda il frontend invia anche il testo di tutte le FAQ. Così J.A.I.R.V.I.S. spiega Timeline, maratone, gradi o "Guarda dopo" in linea con l'app reale, senza inventare funzioni che non esistono. Se la domanda riguarda l'app ma non è coperta, lo dice e rimanda alla pagina FAQ.
- **Personalità coerente**: dà **sempre del Lei** all'utente, mai del tu, anche quando l'utente scrive in modo informale. Lo chiama "signore" con naturalezza e mantiene il tono del maggiordomo digitale: deferente, discreto, con una punta di ironia britannica.
- **Risposte leggibili**: il modello risponde in markdown leggero (grassetto per i titoli, elenchi per gli ordini di visione). Il frontend lo trasforma in testo formattato con un piccolo parser scritto da me, senza mai iniettare HTML: React fa l'escape di tutto.
- **Demo a utilizzo limitato**: ogni utente ha **una domanda ogni 24 ore**, controllata dal backend con un aggiornamento atomico sul database: torna disponibile 24 ore dopo essere stata fatta. Il messaggio di benvenuto invita a cercare prima nelle FAQ le risposte sull'app. Se la risposta fallisce, la domanda non viene consumata.
- **Manutenzione**: se i crediti dell'IA finiscono, J.A.I.R.V.I.S. avvisa che DUM-E e U stanno lavorando alla manutenzione e gli account amministratori ricevono una notifica.
- **Interfaccia da laboratorio Stark**: una sequenza di avvio ("Inizializzazione rete neurale…") e un **globo di neuroni** animato su `<canvas>`, con nodi disposti su una spirale di Fibonacci e impulsi luminosi che viaggiano lungo le sinapsi.
- **Errori gestiti con stile**: se il servizio non risponde, J.A.I.R.V.I.S. si scusa ("I miei sistemi di comunicazione sono temporaneamente offline, signore") invece di mostrare un errore tecnico.

### Come funziona dietro le quinte

```mermaid
sequenceDiagram
    participant U as Utente
    participant F as Frontend (React)
    participant B as Backend (Spring Boot)
    participant O as OpenRouter
    U->>F: scrive una domanda
    F->>B: POST /api/v1/jairvis/ask { prompt, faq } + JWT
    B->>B: compone il system prompt (personalità + regole + FAQ)
    B->>O: chat/completions (modello Claude Haiku 4.5)
    O-->>B: risposta in markdown
    B-->>F: { reply }
    F-->>U: messaggio formattato
```

Ho scelto di **passare dal backend** e non chiamare l'IA direttamente dal browser per due motivi: la chiave API resta segreta sul server e solo gli utenti autenticati possono usare l'assistente. Come provider uso **OpenRouter**, che con un'unica API mi permette di cambiare modello modificando una stringa. Ho scelto **Claude Haiku 4.5** perché è veloce, economico e molto bravo a rispettare le istruzioni di tono e formattazione.

---

## Architettura

```mermaid
flowchart LR
    subgraph Client
        R[React 19 + TypeScript<br/>Vite · Redux Toolkit · Bootstrap/SCSS]
    end
    subgraph Server
        S[Spring Boot 4<br/>REST API · Spring Security + JWT]
        DB[(PostgreSQL)]
    end
    R -- "Axios + JWT" --> S
    R -- "dettagli, cast, trailer" --> TMDB[TMDB API]
    S --> DB
    S -- "locandine, durate, date di uscita" --> TMDB
    S -- "chat" --> OR[OpenRouter · Claude]
    S -- "RSS" --> GN[Google News]
    S -- "HTTPS" --> MAIL[Google Apps Script · Gmail di MARVEList]
```

- Il **catalogo** (285 titoli) vive nel file `marvel_data.json` del backend, nell'ordine di visione. A ogni avvio il `DataSeeder` lo sincronizza con il database, usando titolo + anno come chiave: aggiorna i titoli esistenti **mantenendo gli ID**, e quindi i "visti" degli utenti, e inserisce i nuovi.
- Il `PosterSyncService` completa in background i dati mancanti da TMDB (locandine, durate, episodi) e ogni giorno ricontrolla le date di uscita dei titoli in arrivo.
- Il frontend chiede a TMDB solo i dettagli "di contorno" della scheda (trama, cast, trailer) e salva nel database gli ID e le locandine che trova, così la volta dopo arrivano già dal backend.

---

## Tecnologie e motivazioni

### Frontend

| Tecnologia | Perché l'ho scelta |
| --- | --- |
| **React 19** | È la libreria su cui mi sono formato. Il modello a componenti è perfetto per un'interfaccia fatta di elementi ripetuti (card, accordion, chip) e l'ecosistema è enorme. |
| **TypeScript** | Con tanti dati che viaggiano tra backend, TMDB e componenti (progressi, maratone, notizie), i tipi mi hanno evitato moltissimi bug e reso il refactoring molto più sicuro. |
| **Vite** | Avvio del dev server istantaneo e hot reload rapidissimo. Rispetto a Create React App (ormai deprecato) la differenza si sente ogni giorno. |
| **Redux Toolkit** | Per lo stato globale di autenticazione (token e profilo), letto da navbar, pagine protette e profilo. Toolkit elimina quasi tutto il codice ripetitivo del Redux classico. |
| **React Router 7** | Routing lato client con parametri (`/media/:id`, `/marathons/:id/edit`) e navigazione "indietro" che ripristina filtri, fasi aperte e scroll. |
| **Axios** | Un'unica istanza con un *interceptor* che allega il JWT a ogni chiamata: non devo ricordarmelo in ogni servizio. |
| **Bootstrap 5 + SCSS** | Bootstrap mi dà una griglia responsive solida. Tutto lo stile Marvel (temi per livello, animazioni, card in vetro) l'ho scritto in SCSS con variabili CSS, così cambiare tema è solo questione di cambiare `--accent`. |
| **Vitest** | Si integra con Vite senza configurazione e ha la stessa API di Jest. Lo uso per testare la logica pura: gradi, ordinamenti, notizie, progressi. |
| **ESLint** | Per mantenere il codice coerente e intercettare errori con gli hook di React. |

Non ho usato librerie di animazione né di grafica: le intro, i personaggi a 8 bit (ogni pixel è un `box-shadow`), le card in 3D delle Road To e il globo neurale sono fatti a mano in CSS e Canvas. È stato il modo migliore per imparare davvero come funzionano.

### Backend

| Tecnologia | Perché l'ho scelta |
| --- | --- |
| **Java 21** | Versione LTS moderna: *record* per i DTO immutabili, *pattern matching* e API più espressive. |
| **Spring Boot 4** | Lo standard per le API REST in Java: configurazione automatica, dependency injection e un modulo pronto per ogni esigenza (web, sicurezza, JPA). |
| **Spring Data JPA + Hibernate** | Le relazioni (utenti, titoli visti, preferiti, progressi, maratone) si modellano come entità. I repository generano le query dal nome del metodo (`findAllByUserOrderByStartDateAscIdAsc`). |
| **PostgreSQL** | Database relazionale affidabile e gratuito. I dati dell'app sono fortemente relazionali e servono vincoli di integrità (un solo progresso per utente e titolo). |
| **Spring Security + JWT (jjwt)** | Autenticazione *stateless*: niente sessioni sul server, ogni richiesta porta il suo token. È l'ideale con un frontend separato. |
| **Bean Validation** | Le regole dei dati in ingresso (email valida, password robusta) sono annotazioni sul DTO e i messaggi d'errore arrivano già in italiano al frontend. |
| **Lombok** | Elimina getter, setter, costruttori e builder ripetitivi e lascia le entità leggibili. |
| **Maven** | Gestione delle dipendenze e build standard, con wrapper incluso (`mvnw`). |

### Servizi esterni

| Servizio | Uso |
| --- | --- |
| **TMDB** | Locandine, trame, cast, trailer, durate, episodi e date di uscita |
| **OpenRouter** (Claude Haiku 4.5) | Il "cervello" di J.A.I.R.V.I.S. |
| **Google News RSS** | Le notizie del Daily Bugle, lette dal backend perché il browser le bloccherebbe per CORS |
| **Google Apps Script + Gmail** | Invio delle email di conferma tramite una piccola web app chiamata in HTTPS, con template HTML in stile Marvel e logo incorporato |
| **Vercel** | Hosting del frontend |
| **Render** | Hosting del backend in Docker |
| **Neon** | Database PostgreSQL gratuito e senza scadenza |

---

## La logica più interessante

### Il pianificatore delle maratone

`MarathonScheduler` è la parte di cui vado più fiero. Trasforma una lista di titoli in un calendario rispettando:

- l'**ordine di visione**, che non si salta mai: se un film non entra oggi, tutto ciò che viene dopo slitta a domani;
- il limite di **film a settimana** (azzerato ogni lunedì) e di **episodi al giorno**;
- la scelta di **mescolare o separare** film e serie nello stesso giorno;
- i **titoli in arrivo**, che non vengono messi prima della loro data di uscita;
- i titoli in **"Guarda dopo"**, che vengono saltati.

Il calendario parte **sempre da oggi**, così quello che non ho visto nei giorni passati si sposta da solo. Quello che spunto oggi resta nel giorno, barrato, fino a mezzanotte, per non "tirare" su oggi i contenuti di domani. Se il piano non entra nelle date scelte, l'algoritmo simula fino a 10 anni in avanti per trovare la **data di fine minima** da proporre.

### Progressi sempre coerenti

Ho voluto che "visto", minuti ed episodi non potessero mai contraddirsi:

- segnare un titolo come visto completa anche minuti ed episodi, toglierlo li azzera;
- arrivare all'ultimo minuto o all'ultimo episodio lo segna come visto in automatico;
- la watchlist "Continua a guardare" non si gestisce a mano: si ricava dai titoli iniziati ma non finiti.

### Il sistema dei gradi

Il grado segue i livelli della Timeline: i titoli Marvel Fan visti "restano da parte" finché l'MCU non è completo, e lo stesso vale per Marvel GOD. I titoli non ancora usciti non contano come mancanti. Il calcolo è una funzione pura in TypeScript, coperta da test.

### Esperienza d'uso curata

- **Aggiornamenti ottimistici**: cuori, cerchi e voti cambiano subito e tornano indietro solo se il server risponde con un errore.
- **Memoria di pagina**: tornando indietro da una scheda ritrovo filtri, fasi aperte e posizione di scroll.
- **Caricamento pigro** delle locandine mancanti: vengono cercate su TMDB solo quando la card entra nello schermo (`IntersectionObserver`).
- **Responsive** su tutte le pagine, dalla Timeline al calendario delle maratone.

---

## Sicurezza

- Password salvate con **BCrypt**, mai in chiaro.
- **JWT** firmato, con scadenza a 24 ore. Quando scade, al posto delle pagine compare il minigioco di Iron Man: prendendo la moneta degli Avengers il token scaduto (purché autentico e scaduto da non più di 30 giorni) viene scambiato con uno nuovo tramite `POST /api/v1/auth/refresh`. Il backend tratta un token scaduto come un ospite invece di bloccare la richiesta. Sono pubbliche solo le rotte di autenticazione, le notizie e il ping del keep-alive.
- Account attivo **solo dopo la conferma via email**. Il link porta all'origine del frontend solo se questa è tra quelle ammesse dal CORS, così il token non può essere dirottato su un sito esterno.
- **CORS** limitato a `localhost` e alla rete di casa; online, solo al dominio del frontend.
- Ogni maratona e ogni progresso è legato all'utente del token: non si possono leggere o modificare i dati di altri.
- Il parser del feed RSS ha **DTD ed entità esterne disattivate** (protezione da XXE).
- Le **chiavi segrete** (database, JWT, TMDB, OpenRouter, email) non sono nel codice: in locale arrivano da un file `.env` escluso da git, online dalle variabili d'ambiente di Render e Vercel.

---

## Struttura del progetto

```text
CAPSTONE/
├── render.yaml                    # Blueprint di Render: il backend
├── docs/mail-relay.gs             # web app di Apps Script per l'invio delle email
├── marvelist-frontend/            # React + TypeScript + Vite
│   ├── docs/screenshots/          # gli screenshot di questo README
│   └── src/
│       ├── components/            # card, accordion, intro animate, globo neurale, rating a scudi…
│       ├── pages/                 # Home, Timeline, MediaDetail, Profile, Marathon*, RoadTo, News, Faq, Jairvis…
│       ├── services/              # chiamate al backend (Axios) e a TMDB
│       ├── hooks/                 # useWatchState (stato condiviso Timeline/Road To), usePageMemory
│       ├── store/                 # Redux Toolkit: autenticazione e profilo
│       ├── utils/                 # gradi, ordinamenti, notizie, FAQ, progressi (+ test Vitest)
│       └── styles/main.scss       # tutto lo stile dell'app
│
└── marvelist-backend/             # Spring Boot 4 + Java 21
    ├── Dockerfile                 # immagine per il deploy su Render
    └── src/main/
        ├── java/com/marvelist/backend/
        │   ├── auth/              # registrazione, conferma email, login
        │   ├── security/          # Spring Security, filtro e servizio JWT
        │   ├── controllers/       # REST: media, maratone, utenti, news, jairvis
        │   ├── services/          # logica: MarathonScheduler, MediaService, JairvisService, NewsService…
        │   ├── entities/          # User, Media, UserProgress, Marathon, MarathonItem…
        │   ├── dto/               # oggetti di richiesta/risposta
        │   ├── repositories/      # Spring Data JPA
        │   └── config/            # DataSeeder, CORS, gestione errori
        └── resources/
            ├── marvel_data.json   # il catalogo nell'ordine di visione
            └── templates/email/   # template HTML della mail di conferma
```

### Principali endpoint REST

| Metodo | Endpoint | Descrizione |
| --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Registrazione (invia la mail di conferma) |
| `GET` | `/api/v1/auth/verify?token=…` | Conferma dell'account |
| `POST` | `/api/v1/auth/authenticate` | Login, restituisce il JWT |
| `GET` | `/api/v1/media` | Catalogo nell'ordine di visione |
| `POST` | `/api/v1/media/{id}/seen` | Visto / non visto |
| `POST` | `/api/v1/media/bulk-seen` | Presa visione di un'intera fase |
| `PUT` | `/api/v1/media/{id}/progress` | Minuti o episodi visti |
| `PUT` | `/api/v1/media/{id}/rating` | Voto a scudi |
| `POST` | `/api/v1/media/{id}/favorite` | Preferito |
| `POST` | `/api/v1/media/{id}/watch-later` | "Guarda dopo" |
| `GET` | `/api/v1/media/progress` | Tutti i progressi dell'utente |
| `GET/POST` | `/api/v1/marathons` | Elenco e creazione delle maratone |
| `POST` | `/api/v1/marathons/preview` | Anteprima del piano senza salvare |
| `POST` | `/api/v1/marathons/{id}/check` | Spunta di un film o di un episodio |
| `GET/PUT` | `/api/v1/users/me` | Profilo (nickname e avatar) |
| `GET` | `/api/v1/news` | Notizie del Daily Bugle (pubblico) |
| `GET` | `/api/v1/jairvis/status` | Domande ancora disponibili e stato di manutenzione |
| `POST` | `/api/v1/jairvis/ask` | Domanda a J.A.I.R.V.I.S. |

---

## Avviare il progetto in locale

### Requisiti

- **Node.js** 20.19 o superiore (richiesto da Vite 8)
- **Java 21** (JDK)
- **PostgreSQL** con un database chiamato `marvelist`
- Una chiave API di [TMDB](https://www.themoviedb.org/settings/api) e una di [OpenRouter](https://openrouter.ai/keys)
- Un account Google con la web app di [`docs/mail-relay.gs`](docs/mail-relay.gs) pubblicata su Apps Script (per le email di conferma, vedi [Deploy su Render](#deploy-su-render))

### 1. Backend

```bash
cd marvelist-backend
cp .env.example .env        # poi compila i valori
```

Il file `.env` contiene:

```properties
DB_PASSWORD=la_password_di_postgres
JWT_SECRET_KEY=una_chiave_base64_di_256_bit
TMDB_API_KEY=...
OPENROUTER_API_KEY=...
MAIL_RELAY_URL=https://script.google.com/macros/s/.../exec
MAIL_RELAY_SECRET=la_chiave_condivisa_con_lo_script
```

Poi avvio il server, che parte su `http://localhost:8080`:

```bash
./mvnw spring-boot:run      # su Windows: mvnw.cmd spring-boot:run
```

Al primo avvio Hibernate crea le tabelle, il `DataSeeder` carica il catalogo dal JSON e in background vengono completate locandine e durate da TMDB.

### 2. Frontend

```bash
cd marvelist-frontend
cp .env.example .env        # poi inserisci la chiave TMDB
npm install
npm run dev
```

Il file `.env` del frontend contiene `VITE_TMDB_API_KEY`, usata per cast, trailer e locandine nelle schede dei titoli, e `VITE_KLIPY_API_KEY` ([partner.klipy.com](https://partner.klipy.com/)), usata per cercare le GIF dei commenti: senza, il pulsante GIF resta disattivato.

L'app è su `http://localhost:5173`. Di default il frontend chiama il backend sulla porta 8080 dello stesso host, quindi funziona anche da telefono sulla rete di casa. Per un indirizzo diverso basta impostare `VITE_API_URL`.

### Script disponibili (frontend)

| Comando | Cosa fa |
| --- | --- |
| `npm run dev` | Server di sviluppo con hot reload |
| `npm run build` | Controllo dei tipi + build di produzione in `dist/` |
| `npm run preview` | Anteprima della build |
| `npm run lint` | ESLint |
| `npm test` | Test Vitest |

---

## Deploy online

MARVEList gira su tre servizi, tutti sul piano gratuito:

| Pezzo | Servizio | Indirizzo |
| --- | --- | --- |
| Frontend | [Vercel](https://vercel.com) | [marvelist-eta.vercel.app](https://marvelist-eta.vercel.app) |
| Backend | [Render](https://render.com), Web Service in Docker | [marvelist-backend.onrender.com](https://marvelist-backend.onrender.com/api/v1/news) |
| Database | [Neon](https://neon.com), PostgreSQL | regione di Francoforte |

Il backend è descritto nel file [`render.yaml`](render.yaml) (*Blueprint*). Render e Vercel rifanno il deploy a ogni push su `main`, ognuno guardando solo la propria cartella, quindi una modifica al README non riavvia nulla.

### Le scelte per la produzione

- **Frontend su Vercel**: un sito statico sempre acceso, senza la pausa del piano gratuito di Render, con un indirizzo `.vercel.app` scelto da me.
- **Backend in Docker**: Render non ha un runtime Java nativo, quindi il `Dockerfile` compila il progetto con Maven e lo avvia su una JRE 21.
- **Database su Neon**: il PostgreSQL gratuito di Render scade dopo 30 giorni, quello di Neon no. Il database va in pausa quando non riceve query e si riaccende da solo alla prima richiesta. Il backend lo raggiunge in SSL con l'indirizzo JDBC in `DB_URL`.
- **Email via HTTPS da un account dedicato**: il piano gratuito di Render blocca le porte SMTP, quindi il backend non parla direttamente con Gmail. Invia la mail (HTML e logo in base64) a una web app di Google Apps Script ([`docs/mail-relay.gs`](docs/mail-relay.gs)), che controlla una chiave segreta condivisa e la spedisce da un account Gmail creato solo per MARVEList. Lo script risponde con un redirect alla pagina dell'esito, che il backend legge per sapere se l'invio è andato a buon fine.
- **Routing lato client**: il file `vercel.json` manda ogni percorso a `index.html`, così ricaricare `/timeline` o `/media/42` non dà 404.
- **Configurazione dall'ambiente**: database, porta, CORS, indirizzo del frontend e log SQL si impostano con variabili d'ambiente; in locale valgono i default di sempre.

### Rifare il deploy da zero

1. **Gmail e Apps Script**: creo un account Gmail dedicato a MARVEList e, da quell'account, apro [script.google.com](https://script.google.com), creo un nuovo progetto e incollo il contenuto di `docs/mail-relay.gs`. In *Impostazioni progetto → Proprietà script* aggiungo `SECRET` con una chiave casuale, poi in *Esegui il deployment → Nuovo deployment* scelgo *App web*, eseguita come me e accessibile a *Chiunque*. Autorizzo l'invio di email e copio l'URL che termina con `/exec`.
2. **Neon**: creo un progetto nella regione di Francoforte (AWS `eu-central-1`) e copio host, utente e password dalla stringa di connessione.
3. **Render**: dalla dashboard scelgo *New → Blueprint*, collego il repository GitHub e Render legge `render.yaml`. Inserisco i valori richiesti:
   - `DB_URL`: `jdbc:postgresql://<host di Neon>/neondb?sslmode=require`
   - `DB_USERNAME` e `DB_PASSWORD`: le credenziali di Neon
   - `TMDB_API_KEY` e `OPENROUTER_API_KEY`
   - `MAIL_RELAY_URL` (l'URL della web app) e `MAIL_RELAY_SECRET` (la stessa chiave della proprietà `SECRET`)

   La chiave JWT viene generata da Render. Al primo avvio il backend crea le tabelle e carica il catalogo.
4. **Vercel**: importo il repository, imposto *Root Directory* su `marvelist-frontend` (Vercel riconosce Vite da solo) e chiamo il progetto `marvelist`. Aggiungo le variabili `VITE_API_URL` (`https://marvelist-backend.onrender.com/api/v1`) , `VITE_TMDB_API_KEY` e `VITE_KLIPY_API_KEY`, poi avvio il deploy.

### Limiti del piano gratuito

- Il backend va in pausa dopo circa 15 minuti senza visite: la prima richiesta dopo la pausa può richiedere un minuto, poi l'app torna veloce.
- Neon dà 100 ore di calcolo al mese per progetto; il database si spegne dopo 5 minuti senza query, quindi consuma solo mentre il backend è acceso.
- Apps Script invia fino a circa 100 email al giorno da un account Gmail gratuito.

---

## Test

- **Frontend (Vitest)**: 28 test sulla logica pura. Calcolo dei gradi, ordinamento per fase e livello, riconoscimento dei titoli nelle notizie, percentuali di avanzamento e accorciamento delle trame.
- **Backend (JUnit)**: test su quattro aree.
  - Il **pianificatore delle maratone**: limiti settimanali e giornalieri, giorni misti, titoli in arrivo, data di fine minima, ordine di visione mai scavalcato.
  - La **registrazione con conferma via email**: account disattivato, link scaduto o già usato, token inesistente.
  - Il **link nelle email**: punta solo a origini ammesse.
  - Il **feed delle notizie**: ordinamento, doppioni, date non valide, rifiuto dei DTD.

```bash
# frontend
npm test

# backend
./mvnw test
```

---

## Cosa ho imparato e sviluppi futuri

Questo progetto mi ha fatto lavorare su tutto lo stack: dalla modellazione del database alla sicurezza con JWT, dall'integrazione con API esterne e un modello di IA fino alle animazioni in CSS puro. Le sfide più grandi sono state:

- scrivere un algoritmo di pianificazione che rispettasse insieme ordine, limiti e date di uscita;
- tenere sempre coerenti "visto", minuti ed episodi tra Timeline, schede, maratone e profilo;
- rendere J.A.I.R.V.I.S. affidabile sulle funzioni dell'app, dandogli come contesto le FAQ invece di lasciarlo "inventare".

Tra le idee per il futuro:

- far uscire in automatico i titoli "in arrivo" alla loro data di uscita, senza modificare il JSON;
- una memoria della conversazione per J.A.I.R.V.I.S., così da poter fare domande di seguito;
- maratone condivisibili con gli amici;
- notifiche per le nuove uscite e per i giorni di maratona;
- un'app installabile (PWA) per usarla come un'app nativa sul telefono.

---

<div align="center">

Progetto Capstone realizzato da **Marco Cozma**.

</div>
