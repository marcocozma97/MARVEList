import { useEffect, useMemo, useRef, useState } from 'react';
import { useWatchState } from '../hooks/useWatchState';
import type { MediaItem } from '../services/mediaService';
import { groupByPhase } from '../utils/ordering';
import PhaseList from '../components/PhaseList';
import doomImg from '../assets/roadto/doom-secret-wars.png';
import thanosImg from '../assets/roadto/thano.png';
import spidermanImg from '../assets/roadto/spiderman.png';
import daredevilImg from '../assets/roadto/daredevil.png';

type RoadId = 'secretwars' | 'endgame' | 'spiderverse' | 'defenders';

interface Road {
  id: RoadId;
  title: string;
  hero: string;
  tagline: string;
  image?: string; // personaggio su sfondo trasparente (senza immagine resta il nome del personaggio sullo sfondo)
  theme: { accent: string; accentText: string; accentRgb: string; glow: string };
  pick: (list: MediaItem[]) => MediaItem[];
  // Versioni del percorso tra cui scegliere sopra agli accordion (la prima della lista non è per forza quella iniziale)
  scopes?: RoadScope[];
  defaultScope?: string;
  countdown?: { to: Date; label: string }; // conto alla rovescia verso l'evento finale
}

interface RoadScope {
  id: string;
  label: string;
  tagline?: string; // sottotitolo quando è scelta questa versione (altrimenti quello del percorso)
  pick?: (list: MediaItem[]) => MediaItem[]; // senza pick: tutti i titoli del percorso
}

// Road to Secret Wars "Essenziali": solo i titoli indispensabili, riconosciuti dall'id TMDB
// (X-Men, X2, Il primo vendicatore, The Avengers, Infinity War, Endgame, Loki 1 e 2, Shang-Chi,
// Multiverso della Follia, Wakanda Forever, Deadpool & Wolverine, Brave New World,
// Thunderbolts*, I Fantastici Quattro: Gli Inizi, Avengers: Doomsday e tutti i film di Spider-Man dal 2002:
// Spider-Man 1, 2 e 3, The Amazing Spider-Man 1 e 2, Homecoming, Far from Home, No Way Home, Brand New Day)
const SECRET_WARS_ESSENTIALS = new Set([
  36657, 36658, 1771, 24428, 299536, 299534, 84958, 566525,
  453395, 505642, 533535, 822119, 986056, 617126, 1003596,
  557, 558, 559, 1930, 102382, 315635, 429617, 634649, 969681,
]);

// Uscita di Avengers: Secret Wars
const SECRET_WARS_DATE = new Date(2027, 11, 17);

// Road to Spiderverse, riconosciuti dall'id TMDB.
// MCU: la trilogia di Raimi, i due The Amazing Spider-Man, Homecoming, Far from Home, No Way Home e Brand New Day
const SPIDER_MCU = new Set([557, 558, 559, 1930, 102382, 315635, 429617, 634649, 969681]);
// New MCU: in più l'universo Sony, lo Spider-Verse animato, le serie e i titoli in arrivo
// (Venom, Un nuovo universo, La furia di Carnage, Morbius, Across the Spider-Verse, Madame Web, The Last Dance,
// Kraven, Your Friendly Neighborhood Spider-Man stagioni 1 e 2, Spider-Noir, Beyond the Spider-Verse)
const SPIDER_NEW_MCU = new Set([
  ...SPIDER_MCU,
  335983, 324857, 580489, 526896, 569094, 634492, 912649, 539972, 138503, 220102, 911916,
]);

// Road to Defenders, riconosciuti dall'id TMDB: le serie Netflix (Daredevil, Jessica Jones, Luke Cage, Iron Fist,
// The Defenders, The Punisher), Daredevil: Born Again, She-Hulk, Hawkeye, Echo, No Way Home e Brand New Day
const DEFENDERS = new Set([
  61889, 38472, 62126, 62127, 62285, 67178, 202555,
  92783, 88329, 122226,
  634649, 969681,
]);
// Essenziali: solo le serie dei Defenders e Born Again, senza i film, She-Hulk, Hawkeye, Echo
// e le stagioni che si possono saltare (le stagioni di una serie hanno lo stesso id TMDB: si riconoscono dal titolo)
const DEFENDERS_ESSENTIALS = new Set([61889, 38472, 62126, 62127, 62285, 67178, 202555]);
const DEFENDERS_SKIPPABLE_SEASONS = new Set([
  'The Punisher Season 2', 'Jessica Jones Season 3', 'Luke Cage Season 2', 'Iron Fist Season 2',
]);

const hasTag = (media: MediaItem, tag: string) => (media.tags ?? '').split(',').includes(tag);

const ROADS: Road[] = [
  {
    id: 'secretwars',
    title: 'Road to Secret Wars',
    hero: 'Doctor Doom',
    tagline: 'Tutto quello che serve prima di Avengers: Secret Wars',
    image: doomImg,
    theme: { accent: '#f25a14', accentText: '#ffc23d', accentRgb: '242, 90, 20', glow: '#7a1306' },
    countdown: { to: SECRET_WARS_DATE, label: 'Avengers: Secret Wars' },
    // I titoli segnati "doomsday" nel marvel_data.json (il segno è rimasto quello della vecchia Road to Doomsday)
    pick: list => list.filter(m => m.doomsday === true),
    scopes: [
      { id: 'all', label: 'Tutto' },
      {
        id: 'essential',
        label: 'Essenziali',
        tagline: 'Solo i titoli indispensabili per arrivare pronto al film',
        pick: list => list.filter(m => SECRET_WARS_ESSENTIALS.has(m.tmdbId)),
      },
    ],
    defaultScope: 'all',
  },
  {
    id: 'endgame',
    title: 'Road to Endgame',
    hero: 'Thanos',
    tagline: "La Saga dell'Infinito, fino ad Avengers: Endgame",
    image: thanosImg,
    theme: { accent: '#a855f7', accentText: '#e9d5ff', accentRgb: '168, 85, 247', glow: '#2e1065' },
    pick: list => {
      const endgame = list.find(m => m.title === 'Avengers: Endgame');
      return list.filter(m => m.visionOrder === 'MCU' && (endgame?.sortOrder != null && m.sortOrder != null
        ? m.sortOrder <= endgame.sortOrder
        : m.releaseYear <= 2019));
    },
  },
  {
    id: 'spiderverse',
    title: 'Road to Spiderverse',
    hero: 'Spider-Man',
    tagline: 'Ogni film e serie del mondo di Spider-Man',
    image: spidermanImg,
    theme: { accent: '#ef4444', accentText: '#fecaca', accentRgb: '239, 68, 68', glow: '#1e3a8a' },
    // Tutti i titoli con il tag "spiderverse" nel marvel_data.json
    pick: list => list.filter(m => hasTag(m, 'spiderverse')),
    scopes: [
      {
        id: 'mcu',
        label: 'MCU',
        tagline: "Il punto di partenza: lo Spider-Man dei film, da Raimi a Brand New Day",
        pick: list => list.filter(m => SPIDER_MCU.has(m.tmdbId)),
      },
      {
        id: 'new-mcu',
        label: 'New MCU',
        tagline: "Lo Spider-Man dei film insieme all'universo Sony, allo Spider-Verse animato e ai titoli in arrivo",
        pick: list => list.filter(m => SPIDER_NEW_MCU.has(m.tmdbId)),
      },
      { id: 'all', label: 'Tutto' },
    ],
    defaultScope: 'mcu',
  },
  {
    id: 'defenders',
    title: 'Road to Defenders',
    hero: 'Daredevil',
    image: daredevilImg,
    tagline: 'Le strade di New York: i Defenders di Netflix, Born Again e i loro incroci con l\'MCU',
    theme: { accent: '#d3132f', accentText: '#ff9aa6', accentRgb: '211, 19, 47', glow: '#3d0610' },
    pick: list => list.filter(m => DEFENDERS.has(m.tmdbId)),
    scopes: [
      { id: 'all', label: 'Tutto' },
      {
        id: 'essential',
        label: 'Essenziali',
        tagline: 'Solo le serie dei Defenders e Born Again, senza le stagioni che puoi saltare',
        pick: list => list.filter(m => DEFENDERS_ESSENTIALS.has(m.tmdbId) && !DEFENDERS_SKIPPABLE_SEASONS.has(m.title)),
      },
    ],
    defaultScope: 'all',
  },
];

// Tempo che manca a una data, aggiornato ogni secondo
const useCountdown = (to: Date | undefined) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!to) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [to]);
  if (!to) return null;
  const left = Math.max(0, to.getTime() - now);
  return {
    done: left === 0,
    days: Math.floor(left / 86400000),
    hours: Math.floor(left / 3600000) % 24,
    minutes: Math.floor(left / 60000) % 60,
    seconds: Math.floor(left / 1000) % 60,
  };
};

const Countdown = ({ to, label }: { to: Date; label: string }) => {
  const left = useCountdown(to)!;
  const day = to.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  if (left.done) return <p className="road-countdown is-done"><strong>{label}</strong> è uscito: lo scontro finale è iniziato!</p>;
  const parts = [
    { value: left.days, unit: left.days === 1 ? 'giorno' : 'giorni' },
    { value: left.hours, unit: 'ore' },
    { value: left.minutes, unit: 'min' },
    { value: left.seconds, unit: 'sec' },
  ];
  return (
    <div className="road-countdown" role="timer" aria-label={`Mancano ${left.days} giorni all'uscita di ${label}, il ${day}`}>
      <span className="road-countdown-label">Countdown a <strong>{label}</strong> · {day}</span>
      <span className="road-countdown-parts" aria-hidden="true">
        {parts.map(p => (
          <span key={p.unit} className="road-countdown-part">
            <span className="road-countdown-value">{String(p.value).padStart(2, '0')}</span>
            <span className="road-countdown-unit">{p.unit}</span>
          </span>
        ))}
      </span>
    </div>
  );
};

// Card "selezione personaggio": inclinazione 3D che segue il puntatore
const RoadCard = ({ road, count, seen, selected, dimmed, onSelect }: {
  road: Road; count: number; seen: number; selected: boolean; dimmed: boolean; onSelect: () => void;
}) => {
  const ref = useRef<HTMLButtonElement>(null);

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--tilt-x', `${(-y * 14).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${(x * 18).toFixed(2)}deg`);
    el.style.setProperty('--shine-x', `${((x + 0.5) * 100).toFixed(1)}%`);
    // Valori numerici per il parallasse: i livelli del disegno si spostano a profondità diverse
    el.style.setProperty('--px', x.toFixed(3));
    el.style.setProperty('--py', y.toFixed(3));
  };
  const onLeave = () => {
    ['--tilt-x', '--tilt-y'].forEach(v => ref.current?.style.setProperty(v, '0deg'));
    ['--px', '--py'].forEach(v => ref.current?.style.setProperty(v, '0'));
  };

  const percent = count ? Math.round((seen / count) * 100) : 0;
  const countdown = useCountdown(road.countdown?.to);

  return (
    <button
      ref={ref}
      type="button"
      className={`road-card road-${road.id} ${selected ? 'is-selected' : ''} ${dimmed ? 'is-dimmed' : ''}`}
      style={{ '--accent': road.theme.accent, '--accent-rgb': road.theme.accentRgb, '--road-glow': road.theme.glow } as React.CSSProperties}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <span className="road-card-inner">
        <span className="road-card-bg" aria-hidden="true" />
        <span className="road-card-particles" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
        <span className="road-card-hero-name" aria-hidden="true">{road.hero}</span>
        <span className="road-card-art">
          {road.image && <img src={road.image} alt={road.hero} className="road-card-img" draggable={false} />}
        </span>
        <span className="road-card-shine" aria-hidden="true" />
        <span className="road-card-footer">
          <span className="road-card-kicker">Road to</span>
          <span className="road-card-title">{road.title.replace(/^Road to /, '')}</span>
          {/* I giorni mancanti stanno a destra, sulla stessa riga: i testi restano alla stessa altezza in tutte le card */}
          <span className="road-card-meta-row">
            <span className="road-card-meta">{count} titoli · {percent}% visto</span>
            {countdown && !countdown.done && (
              <span className="road-card-countdown" title={`Mancano ${countdown.days} giorni a ${road.countdown!.label}`}>⏳ {countdown.days}<span className="road-card-countdown-long"> {countdown.days === 1 ? 'giorno' : 'giorni'}</span><span className="road-card-countdown-short" aria-hidden="true">g</span></span>
            )}
          </span>
          <span className="road-card-progress"><span style={{ width: `${percent}%` }} /></span>
        </span>
      </span>
      {selected && <span className="road-card-pointer" aria-hidden="true">▼</span>}
    </button>
  );
};

const RoadTo = () => {
  const watch = useWatchState();
  const { mediaList, seenItems, isLoading, error, isSkipped } = watch;
  const [selectedId, setSelectedId] = useState<RoadId | null>(null);
  const [scope, setScope] = useState('all');
  const listRef = useRef<HTMLDivElement>(null);

  const lists = useMemo(
    () => Object.fromEntries(ROADS.map(r => [r.id, r.pick(mediaList)])) as Record<RoadId, MediaItem[]>,
    [mediaList]
  );

  const select = (id: RoadId) => {
    setSelectedId(prev => prev === id ? null : id);
    setScope(ROADS.find(r => r.id === id)?.defaultScope ?? 'all');
    // Dopo la selezione si scende agli accordion del percorso scelto
    window.setTimeout(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  };

  const selected = ROADS.find(r => r.id === selectedId) ?? null;
  // Ogni versione del percorso con i suoi titoli (le versioni restringono la lista completa del percorso)
  const scopeLists = useMemo(() => {
    if (!selected?.scopes) return null;
    const full = lists[selected.id] ?? [];
    return selected.scopes.map(sc => ({ ...sc, items: sc.pick ? sc.pick(full) : full }));
  }, [selected, lists]);
  const activeScope = scopeLists?.find(sc => sc.id === scope) ?? null;
  const shownList = selected ? (activeScope ? activeScope.items : lists[selected.id]) : [];
  const scopeIndex = scopeLists ? Math.max(0, scopeLists.findIndex(sc => sc.id === scope)) : 0;
  // Un backend non aggiornato non invia i segni "doomsday" (Road to Secret Wars) e i tag del JSON
  const missingRoadData = !isLoading && mediaList.length > 0 && mediaList.every(m => m.doomsday == null && m.tags == null);

  return (
    <div className="road-page">
      <div className="container road-header">
        <h1 className="road-heading"><span>Road</span> to</h1>
        <p className="road-subheading">Scegli il tuo percorso: ogni personaggio ti prepara a un grande evento Marvel.</p>
      </div>

      <div className="container">
        {error && <div className="alert-marvel">{error}</div>}
        {missingRoadData && (
          <div className="alert-marvel" role="status">
            Il server non sta inviando i dati delle Road To (Secret Wars e Spiderverse): riavvia il backend per caricarli.
          </div>
        )}
        <div className="road-select" role="group" aria-label="Scegli una Road To">
          {ROADS.map(road => {
            // Come negli accordion: i titoli in "Guarda dopo" riempiono la percentuale del percorso
            const items = lists[road.id] ?? [];
            return (
              <RoadCard
                key={road.id}
                road={road}
                count={items.length}
                seen={items.filter(m => seenItems.includes(m.id) || isSkipped(m.id)).length}
                selected={selectedId === road.id}
                dimmed={selectedId !== null && selectedId !== road.id}
                onSelect={() => select(road.id)}
              />
            );
          })}
        </div>
      </div>

      <div ref={listRef} className="container road-list-anchor">
        {selected && (
          <section
            key={selected.id}
            className="road-list"
            style={{ '--accent': selected.theme.accent, '--accent-text': selected.theme.accentText, '--accent-rgb': selected.theme.accentRgb } as React.CSSProperties}
          >
            <div className="road-list-header">
              <div className="road-list-heading">
                <h2>{selected.title}</h2>
                <p>{activeScope?.tagline ?? selected.tagline}</p>
                {selected.countdown && <Countdown to={selected.countdown.to} label={selected.countdown.label} />}
              </div>
              {scopeLists && (
                <div
                  className="road-scope"
                  role="radiogroup"
                  aria-label="Titoli da mostrare"
                  style={{ '--n': scopeLists.length, '--i': scopeIndex } as React.CSSProperties}
                >
                  <span className="road-scope-thumb" aria-hidden="true" />
                  {scopeLists.map(sc => (
                    <button
                      key={sc.id}
                      type="button"
                      role="radio"
                      aria-checked={scope === sc.id}
                      className={`road-scope-option ${scope === sc.id ? 'active' : ''}`}
                      onClick={() => setScope(sc.id)}
                    >
                      <span className="road-scope-label">{sc.label}</span>
                      <span className="road-scope-count">{sc.items.length} titoli</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {isLoading
              ? <div className="page-loader-inline"><div className="spinner-border" role="status"></div></div>
              : (
                <div key={scope} className="road-scope-list">
                  <PhaseList groups={groupByPhase(shownList)} watch={watch} emptyText="Nessun titolo in questo percorso." />
                </div>
              )}
          </section>
        )}
      </div>
    </div>
  );
};

export default RoadTo;
