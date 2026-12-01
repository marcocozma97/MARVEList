import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { comicService, type ComicProgressEntry, type ComicState } from '../services/comicService';
import {
  COMIC_CARDS, COMIC_CATEGORIES, hexToRgb, trackedComics,
  type ComicCard, type ComicEmblem, type ComicEntry, type TrackedComic,
} from '../data/comics';
import { errorMessage } from '../utils/marathon';
import { showFullTitle } from '../utils/fullTitle';
import SlowLoader from '../components/SlowLoader';
import { canSeeComics } from '../utils/comicsAccess';

type ProgressMap = Record<string, ComicProgressEntry>;
type Change = { percent?: number; readLater?: boolean };

const toMap = (state: ComicState): ProgressMap => Object.fromEntries(state.items.map(i => [i.comicKey, i]));

const cardsStats = (cards: ComicCard[], progress: ProgressMap) => {
  const keys = cards.flatMap(c => trackedComics(c).map(t => t.key));
  const read = keys.filter(k => (progress[k]?.percent ?? 0) >= 100).length;
  return { total: keys.length, read, fraction: keys.length ? read / keys.length : 0 };
};

const themeStyle = (colors: [string, string]) => ({
  '--accent': colors[0],
  '--accent-rgb': hexToRgb(colors[0]),
  '--accent-2': colors[1],
  '--road-glow': `rgba(${hexToRgb(colors[1])}, 0.55)`,
} as React.CSSProperties);

const EmblemArt = ({ emblem }: { emblem: ComicEmblem }) => (
  <span
    className={`comic-emblem comic-emblem-${emblem.type} ${emblem.shape ? `is-${emblem.shape}` : ''} ${(emblem.text?.length ?? 0) > 2 ? 'is-xlong' : (emblem.text?.length ?? 0) > 1 ? 'is-long' : ''}`}
    aria-hidden="true"
  >
    {(emblem.type === 'letter' || emblem.type === 'shield') && <span className="comic-emblem-text">{emblem.text}</span>}
    {emblem.type === 'reactor' && <i />}
    {(emblem.type === 'hammer' || emblem.type === 'hourglass' || emblem.type === 'x' || emblem.type === 'mask') && <><i /><b /></>}
    {emblem.type === 'claws' && <><i /><b /><em /></>}
  </span>
);

const ComicCardButton = ({ card, read, total, selected, dimmed, onSelect }: {
  card: ComicCard; read: number; total: number; selected: boolean; dimmed: boolean; onSelect: () => void;
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const available = !!card.guide;

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--tilt-x', `${(-y * 14).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${(x * 18).toFixed(2)}deg`);
    el.style.setProperty('--shine-x', `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--px', x.toFixed(3));
    el.style.setProperty('--py', y.toFixed(3));
  };
  const onLeave = () => {
    ['--tilt-x', '--tilt-y'].forEach(v => ref.current?.style.setProperty(v, '0deg'));
    ['--px', '--py'].forEach(v => ref.current?.style.setProperty(v, '0'));
  };

  const percent = total ? Math.round((read / total) * 100) : 0;

  return (
    <button
      ref={ref}
      type="button"
      className={`road-card comic-card ${selected ? 'is-selected' : ''} ${dimmed ? 'is-dimmed' : ''} ${available ? '' : 'is-soon'}`}
      style={themeStyle(card.colors)}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={available ? onSelect : undefined}
      aria-pressed={available ? selected : undefined}
      aria-disabled={!available}
      aria-label={available ? `${card.name}: ${read} letti su ${total}` : `${card.name}: guida in arrivo`}
    >
      <span className="road-card-inner">
        <span className="road-card-bg" aria-hidden="true" />
        {card.image
          ? <img src={card.image} alt="" className="comic-card-cover" loading="lazy" draggable={false} />
          : <span className="comic-card-art"><span className="comic-card-halftone" aria-hidden="true" /><EmblemArt emblem={card.emblem} /></span>}
        <span className="road-card-particles" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
        <span className="road-card-shine" aria-hidden="true" />
        {!available && <span className="comic-card-soon">In arrivo</span>}
        <span className="road-card-footer">
          <span className="road-card-title comic-card-title">{card.name}</span>
          <span className="road-card-meta">{available ? `${total} fumetti · ${read} letti · ${percent}%` : `${card.planned} consigli in preparazione`}</span>
          {available && <span className="road-card-progress"><span style={{ width: `${percent}%` }} /></span>}
        </span>
      </span>
      {selected && <span className="road-card-pointer" aria-hidden="true">▼</span>}
    </button>
  );
};

const ComicBadge = ({ name, glyph, badge, fraction, read, total }: {
  name: string; glyph: string; badge: [string, string]; fraction: number; read: number; total: number;
}) => (
  <span
    className={`comic-badge ${fraction >= 1 ? 'is-complete' : ''}`}
    style={{ '--badge-a': badge[0], '--badge-b': badge[1], '--badge-color': fraction.toFixed(3) } as React.CSSProperties}
  >
    <span className="comic-badge-shield is-all" aria-hidden="true">{glyph}</span>
    <span className="comic-badge-text">
      <span className="comic-badge-name">{name}</span>
      <span className="comic-badge-count">{read}/{total} letti{fraction >= 1 ? ' · completato' : ''}</span>
    </span>
  </span>
);

const ComicItem = ({ entry, emblem, progress, prerequisite, featured, onChange }: {
  entry: ComicEntry;
  emblem: ComicEmblem;
  progress: ComicProgressEntry | undefined;
  prerequisite?: boolean;
  featured?: boolean;
  onChange: (change: Change) => void;
}) => {
  const saved = progress?.percent ?? 0;
  const [draft, setDraft] = useState<number | null>(null);
  const percent = draft ?? saved;
  const read = saved >= 100;
  const readLater = !!progress?.readLater;
  const why = prerequisite ? (entry.perche_serve ?? entry.perche_leggerlo) : (entry.perche_leggerlo ?? entry.perche_serve);

  const commit = () => {
    if (draft === null) return;
    if (draft !== saved) onChange({ percent: draft });
    setDraft(null);
  };

  return (
    <article className={`comic-item ${featured ? 'is-featured' : ''} ${read ? 'is-read' : ''} ${readLater && !read ? 'is-later' : ''}`}>
      <div className="comic-item-cover">
        {entry.copertina
          ? <img src={entry.copertina} alt={`Copertina di ${entry.titolo_originale ?? entry.titolo_italiano}`} loading="lazy" />
          : <span className="comic-item-cover-empty" aria-hidden="true"><span className="comic-card-halftone" /><EmblemArt emblem={emblem} /></span>}
        <span className="comic-item-number" aria-hidden="true">{featured ? '★' : entry.posizione}</span>
        {read && <span className="comic-item-done">✔ Letto</span>}
      </div>
      <div className="comic-item-body">
        {featured && <span className="comic-item-kicker">L'evento</span>}
        <h4 className="comic-item-title" onMouseEnter={showFullTitle}><span data-clamp>{entry.titolo_italiano}</span></h4>
        {entry.titolo_originale && <p className="comic-item-original">{entry.titolo_originale}</p>}
        {entry.autori?.length ? <p className="comic-item-authors">{entry.autori.join(', ')}</p> : null}
        {(entry.autore || entry.disegnatore) && (
          <p className="comic-item-authors">
            {entry.autore && <>Testi: {entry.autore}</>}
            {entry.autore && entry.disegnatore && ' · '}
            {entry.disegnatore && <>Disegni: {entry.disegnatore}</>}
          </p>
        )}
        {entry.numeri_originali && <p className="comic-item-issues">{entry.numeri_originali}</p>}
        <div className="comic-item-chips">
          {entry.tipologia && <span className="chip chip-accent-soft">{entry.tipologia}</span>}
          {entry.anno && <span className="chip">{entry.anno}</span>}
          {entry.livello_difficolta && <span className="chip">{entry.livello_difficolta}</span>}
          {entry.formato_consigliato && <span className="chip">{entry.formato_consigliato}</span>}
          {entry.conoscenze_pregresse_richieste !== undefined && (
            <span className={`chip ${entry.conoscenze_pregresse_richieste ? 'chip-later' : 'chip-success'}`}>
              {entry.conoscenze_pregresse_richieste ? 'Meglio leggere prima i precedenti' : 'Nessuna conoscenza richiesta'}
            </span>
          )}
          {entry.dipende_da_precedente && <span className="chip chip-info">Continua dal precedente</span>}
        </div>
        {why && <p className="comic-item-why"><strong>{prerequisite ? 'Perché serve:' : 'Perché leggerlo:'}</strong> {why}</p>}
        {entry.cosa_imparerai && <p className="comic-item-why"><strong>Cosa imparerai:</strong> {entry.cosa_imparerai}</p>}
        {entry.prerequisiti && <p className="comic-item-why comic-item-prereq"><strong>Prerequisiti:</strong> {entry.prerequisiti}</p>}
        <div className="comic-item-tracker">
          <div className="comic-item-actions">
            <button type="button" className={`btn-chip ${read ? 'is-on' : ''}`} onClick={() => onChange({ percent: read ? 0 : 100 })} aria-pressed={read}>
              {read ? '✔ Letto' : 'Segna come letto'}
            </button>
            <button type="button" className={`btn-chip ${readLater ? 'is-later' : ''}`} onClick={() => onChange({ readLater: !readLater })} aria-pressed={readLater}>
              {readLater ? '⏱ In "Leggi dopo"' : '⏱ Leggi dopo'}
            </button>
          </div>
          <label className="comic-item-percent">
            <span>Letto al <strong>{percent}%</strong></span>
            <input
              type="range"
              className="minutes-range"
              min={0}
              max={100}
              step={5}
              value={percent}
              style={{ '--fill': `${percent}%` } as React.CSSProperties}
              onChange={(e) => setDraft(Number(e.target.value))}
              onPointerUp={commit}
              onKeyUp={commit}
              onBlur={commit}
              aria-label={`Quanto hai letto di ${entry.titolo_italiano}`}
            />
          </label>
        </div>
      </div>
    </article>
  );
};

const phaseKey = (fase?: string) => (fase ?? '').split(':')[0].trim();

const GuideList = ({ card, progress, onChange }: { card: ComicCard; progress: ProgressMap; onChange: (key: string, change: Change) => void }) => {
  const guide = card.guide!;
  const items = trackedComics(card);
  const before = items.filter(t => t.prerequisite);
  const main = items.filter(t => !t.prerequisite);
  const isEvent = card.category === 'grandi-eventi' || before.length > 0;
  const render = (t: TrackedComic, featured = false) => (
    <ComicItem key={t.key} entry={t.entry} emblem={card.emblem} progress={progress[t.key]} prerequisite={t.prerequisite} featured={featured} onChange={change => onChange(t.key, change)} />
  );

  const phases = main.some(t => t.entry.fase)
    ? [...new Set(main.map(t => phaseKey(t.entry.fase)))].map(key => {
      const list = main.filter(t => phaseKey(t.entry.fase) === key);
      return { title: list[0].entry.fase ?? '', list };
    })
    : [{ title: 'Percorso di lettura', list: main }];

  return (
    <section id={`comic-guide-${card.id}`} className="road-list comic-list" style={themeStyle(card.colors)}>
      <div className="road-list-header">
        <div className="road-list-heading">
          <h2>{guide.personaggio || card.name}</h2>
          <p>{[guide.nome_reale, guide.descrizione_breve_card ?? `${main.length} fumetti consigliati, nell'ordine in cui leggerli`].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {isEvent ? (
        <>
          {main[0] && <div className="comic-phase"><div className="comic-phase-items">{render(main[0], true)}</div></div>}
          {before.length > 0 && (
            <div className="comic-phase">
              <h3 className="comic-phase-title">Cosa leggere prima</h3>
              <p className="comic-phase-hint">I titoli che servono per capire l'evento, senza spoiler: per ognuno trovi perché è importante.</p>
              <div className="comic-phase-items">{before.map(t => render(t))}</div>
            </div>
          )}
          {main.length > 1 && (
            <div className="comic-phase">
              <h3 className="comic-phase-title">Per completare l'evento</h3>
              <div className="comic-phase-items">{main.slice(1).map(t => render(t))}</div>
            </div>
          )}
        </>
      ) : phases.map(({ title, list }) => (
        <div key={title} className="comic-phase">
          <h3 className="comic-phase-title">{title}</h3>
          <div className="comic-phase-items">{list.map(t => render(t))}</div>
        </div>
      ))}
    </section>
  );
};

const ALL_FILTER = { id: null as string | null, name: 'Tutte le categorie', glyph: '★', colors: ['#e62429', '#f2b705'] as [string, string] };

const Comics = () => {
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const profile = useSelector((state: RootState) => state.auth.profile);
  const allowed = canSeeComics(profile?.email);

  const [progress, setProgress] = useState<ProgressMap>({});
  const [filter, setFilter] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [choosingFilter, setChoosingFilter] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !allowed) return;
    comicService.getState()
      .then(state => { setProgress(toMap(state)); setFilter(state.badge); })
      .catch(e => setError(errorMessage(e, 'Impossibile caricare i tuoi fumetti. Riprova tra poco.')))
      .finally(() => setIsLoading(false));
  }, [isAuthenticated, allowed]);

  if (!isAuthenticated) return <Navigate to="/login" />;
  if (!profile) return <SlowLoader />;
  if (!allowed) return <Navigate to="/" />;

  const update = async (key: string, change: Change) => {
    const previous = progress;
    const current = progress[key] ?? { comicKey: key, percent: 0, readLater: false };
    setProgress({ ...progress, [key]: { ...current, ...change } });
    setError(null);
    try {
      setProgress(toMap(await comicService.update(key, change)));
    } catch (e) {
      setProgress(previous);
      setError(errorMessage(e, 'Salvataggio non riuscito. Riprova.'));
    }
  };

  const chooseFilter = async (id: string | null) => {
    setChoosingFilter(false);
    const previous = filter;
    setFilter(id);
    try { setFilter((await comicService.setBadge(id)).badge); }
    catch { setFilter(previous); }
  };

  const select = (id: string) => {
    setChoosingFilter(false);
    setSelectedId(prev => prev === id ? null : id);
    window.setTimeout(() => document.getElementById(`comic-guide-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  };

  const activeCategory = COMIC_CATEGORIES.find(c => c.id === filter) ?? null;
  const shownCategories = activeCategory ? [activeCategory] : COMIC_CATEGORIES;
  const availableCards = shownCategories.flatMap(c => c.cards).filter(c => c.guide);
  const tracked = availableCards.flatMap(c => trackedComics(c)).map(t => progress[t.key]);
  const stats = cardsStats(availableCards, progress);
  const readingCount = tracked.filter(p => p && p.percent > 0 && p.percent < 100).length;
  const laterCount = tracked.filter(p => p?.readLater && p.percent < 100).length;
  const startedGuides = availableCards.filter(c => trackedComics(c).some(t => (progress[t.key]?.percent ?? 0) > 0)).length;
  const filterInfo = activeCategory ? { name: activeCategory.name, glyph: activeCategory.glyph, colors: activeCategory.colors } : ALL_FILTER;
  const options = [
    { ...ALL_FILTER, stats: cardsStats(COMIC_CARDS.filter(c => c.guide), progress) },
    ...COMIC_CATEGORIES.map(c => ({ id: c.id as string | null, name: c.name, glyph: c.glyph, colors: c.colors, stats: cardsStats(c.cards.filter(card => card.guide), progress) })),
  ];

  return (
    <div className="road-page comics-page">
      <div className="container road-header">
        <h1 className="road-heading"><span>Fumetti</span></h1>
        <p className="road-subheading">Non sono tutti i fumetti Marvel: è una guida per iniziare. Scegli un personaggio o un evento, scopri da dove partire e segna quello che leggi.</p>
      </div>

      <div className="container">
        {error && <div className="alert-marvel" role="alert">{error}</div>}

        <section className="comic-summary glass-card" aria-label="Le tue letture">
          <div className="comic-badge-wrap">
            <button type="button" className="comic-badge-button" onClick={() => setChoosingFilter(v => !v)} aria-expanded={choosingFilter} title="Filtra per categoria">
              <ComicBadge name={filterInfo.name} glyph={filterInfo.glyph} badge={filterInfo.colors} {...stats} />
              <span className="comic-badge-change">Filtra per categoria ▾</span>
            </button>
            {choosingFilter && (
              <div className="comic-badge-menu" role="menu">
                {options.map(o => (
                  <button key={o.id ?? 'all'} type="button" role="menuitemradio" aria-checked={o.id === filter} className="comic-badge-option" onClick={() => chooseFilter(o.id)}>
                    <ComicBadge name={o.name} glyph={o.glyph} badge={o.colors} {...o.stats} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="stats-grid comic-stats">
            <div className="stat-tile"><span className="stat-value text-accent">{stats.read}<small>/{stats.total}</small></span><span className="stat-label">Fumetti letti</span></div>
            <div className="stat-tile"><span className="stat-value text-info-soft">{readingCount}</span><span className="stat-label">In lettura</span></div>
            <div className="stat-tile"><span className="stat-value text-gold">{laterCount}</span><span className="stat-label">Da leggere dopo</span></div>
            <div className="stat-tile"><span className="stat-value">{startedGuides}<small>/{availableCards.length}</small></span><span className="stat-label">Guide iniziate</span></div>
          </div>
        </section>

        {shownCategories.map(category => {
          const selected = category.cards.find(c => c.id === selectedId && c.guide) ?? null;
          const ready = category.cards.filter(c => c.guide).length;
          return (
            <section key={category.id} className="comic-category" style={themeStyle(category.colors)}>
              <div className="comic-category-head">
                <h2 className="comic-category-title"><span aria-hidden="true">{category.glyph}</span> {category.name}</h2>
                <p className="comic-category-desc">{category.description}</p>
                <span className="comic-category-count">{ready}/{category.cards.length} guide pronte</span>
              </div>
              <div className="road-select comic-select" role="group" aria-label={category.name}>
                {category.cards.map(card => {
                  const s = cardsStats([card], progress);
                  return (
                    <ComicCardButton
                      key={card.id}
                      card={card}
                      read={s.read}
                      total={s.total}
                      selected={selectedId === card.id}
                      dimmed={selected !== null && selectedId !== card.id}
                      onSelect={() => select(card.id)}
                    />
                  );
                })}
              </div>
              {selected && (isLoading
                ? <div className="page-loader-inline"><div className="spinner-border" role="status"></div></div>
                : <GuideList card={selected} progress={progress} onChange={update} />)}
            </section>
          );
        })}
      </div>
    </div>
  );
};

export default Comics;
